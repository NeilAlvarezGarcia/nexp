CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`name` text NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`period_id` integer NOT NULL,
	`subcategory_id` integer NOT NULL,
	`title` text NOT NULL,
	`amount` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT `fk_expenses_period_id_periods_id_fk` FOREIGN KEY (`period_id`) REFERENCES `periods`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_expenses_subcategory_id_subcategories_id_fk` FOREIGN KEY (`subcategory_id`) REFERENCES `subcategories`(`id`)
);
--> statement-breakpoint
CREATE TABLE `periods` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`name` text NOT NULL,
	`budget` integer NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`opened_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`closed_at` integer
);
--> statement-breakpoint
CREATE TABLE `subcategories` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`category_id` integer NOT NULL,
	`name` text NOT NULL,
	CONSTRAINT `fk_subcategories_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `expenses_period_id_idx` ON `expenses` (`period_id`,`id`);--> statement-breakpoint
CREATE INDEX `expenses_subcategory_id_idx` ON `expenses` (`subcategory_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `periods_one_open_idx` ON `periods` (`status`) WHERE status = 'open';--> statement-breakpoint
CREATE UNIQUE INDEX `subcategories_category_name_idx` ON `subcategories` (`category_id`,`name`);