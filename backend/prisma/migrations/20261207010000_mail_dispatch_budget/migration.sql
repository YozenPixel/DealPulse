CREATE TABLE "MailDispatchBudget" (
    "id" INTEGER NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL,
    CONSTRAINT "MailDispatchBudget_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MailDispatchBudget_singleton" CHECK ("id" = 1),
    CONSTRAINT "MailDispatchBudget_positive_count" CHECK ("count" > 0)
);