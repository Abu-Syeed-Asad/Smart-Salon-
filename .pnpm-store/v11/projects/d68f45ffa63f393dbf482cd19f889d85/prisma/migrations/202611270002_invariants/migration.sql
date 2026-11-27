-- Guard financial/queue invariants even when writes bypass the HTTP API.
CREATE UNIQUE INDEX "Ticket_one_serving_per_cutter" ON "Ticket" ("cutterId") WHERE status = 'SERVING';
ALTER TABLE "Quota" ADD CONSTRAINT "Quota_daily_limit" CHECK (used BETWEEN 0 AND 3);
ALTER TABLE "Review" ADD CONSTRAINT "Review_rating_range" CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE "Product" ADD CONSTRAINT "Product_stock_nonnegative" CHECK (quantity >= 0 AND "lowStockThreshold" >= 0);
ALTER TABLE "Service" ADD CONSTRAINT "Service_positive_duration" CHECK (minutes > 0 AND price >= 0);
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_totals_nonnegative" CHECK (minutes > 0 AND total >= 0);
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_nonnegative" CHECK (amount >= 0);
ALTER TABLE "SalaryPayout" ADD CONSTRAINT "SalaryPayout_positive" CHECK (amount > 0);
ALTER TABLE "Staff" ADD CONSTRAINT "Staff_salary_nonnegative" CHECK (salary >= 0);
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_positive" CHECK (amount > 0);
CREATE INDEX "Ticket_no_show_scan" ON "Ticket" (status, date, "calledAt");
CREATE INDEX "Payment_created_at" ON "Payment" ("createdAt");
CREATE INDEX "Expense_salon_created_at" ON "Expense" ("salonId", "createdAt");
