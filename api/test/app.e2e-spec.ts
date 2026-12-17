import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('Expense API (e2e)', () => {
  let app: INestApplication<App>;
  let dir: string;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    // A fresh database file, migrated at startup.
    dir = mkdtempSync(join(tmpdir(), 'n-exp-'));
    process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('reports health', () => {
    return api().get('/health').expect(200).expect({ status: 'ok' });
  });

  it('runs a period from open to closed', async () => {
    const period = (
      await api()
        .post('/periods')
        .send({ name: 'December', budget: 10000 })
        .expect(201)
    ).body;
    expect(period).toMatchObject({ status: 'open', budget: 10000, spent: 0 });

    // Only one period is open at a time.
    await api().post('/periods').send({ name: 'Jan', budget: 1 }).expect(409);
    // Whole amounts only.
    await api().post('/periods').send({ name: 'x', budget: 10.5 }).expect(400);

    const home = (await api().post('/categories').send({ name: 'Home' })).body;
    await api().post('/categories').send({ name: 'Home' }).expect(409);
    const rent = (
      await api()
        .post(`/categories/${home.id}/subcategories`)
        .send({ name: 'Rent' })
        .expect(201)
    ).body;
    await api()
      .post('/categories/999/subcategories')
      .send({ name: 'x' })
      .expect(404);

    const expenses = `/periods/${period.id}/expenses`;
    for (let i = 1; i <= 7; i++) {
      await api()
        .post(expenses)
        .send({ subcategoryId: rent.id, title: `e${i}`, amount: 1000 * i })
        .expect(201);
    }
    await api()
      .post(expenses)
      .send({ subcategoryId: rent.id, title: 'x', amount: 0 })
      .expect(400);
    await api()
      .post(expenses)
      .send({ subcategoryId: 999, title: 'x', amount: 5 })
      .expect(404);

    const summary = (await api().get(`/periods/${period.id}/summary`)).body;
    expect(summary.period.spent).toBe(28000);
    expect(summary.categories).toEqual([
      { id: home.id, name: 'Home', spent: 28000 },
    ]);

    const detail = (
      await api().get(`/periods/${period.id}/categories/${home.id}`)
    ).body;
    expect(detail.expenseCount).toBe(7);
    expect(
      detail.recentExpenses.map((e: { title: string }) => e.title),
    ).toEqual(['e7', 'e6', 'e5', 'e4', 'e3']);
    expect(detail.subcategories).toEqual([
      { id: rent.id, name: 'Rent', spent: 28000 },
    ]);

    const page = (await api().get(`${expenses}?limit=3`)).body;
    expect(page.items).toHaveLength(3);
    const rest = (
      await api().get(`${expenses}?limit=10&before=${page.nextCursor}`)
    ).body;
    expect(rest.items).toHaveLength(4);
    expect(rest.nextCursor).toBeNull();

    // A subcategory or category with expenses can't be deleted.
    await api().delete(`/subcategories/${rent.id}`).expect(409);
    await api().delete(`/categories/${home.id}`).expect(409);

    await api()
      .patch(`/periods/${period.id}`)
      .send({ budget: 20000 })
      .expect(200);
    await api().post(`/periods/${period.id}/close`).expect(200);
    await api().post(`/periods/${period.id}/close`).expect(409);

    // A closed period is locked.
    await api()
      .post(expenses)
      .send({ subcategoryId: rent.id, title: 'late', amount: 5 })
      .expect(409);
    await api().delete(`/expenses/${page.items[0].id}`).expect(409);

    const reopened = (await api().post(`/periods/${period.id}/reopen`)).body;
    expect(reopened).toMatchObject({ status: 'open', budget: 20000 });
    await api().delete(`/expenses/${page.items[0].id}`).expect(204);
    expect((await api().get('/periods')).body[0].spent).toBe(21000);
  });
});
