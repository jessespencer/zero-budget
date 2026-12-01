import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { createTestDb } from "../../setup/test-db";

const sql = fs.readFileSync(
  path.join(process.cwd(), "lib/migrations/files/031_overspend_reset_month.sql"),
  "utf-8"
);

describe("migration 031 — overspend reset month", () => {
  it("starts next month, so nothing on screen moves", () => {
    const db = createTestDb();
    db.prepare("DELETE FROM app_settings WHERE key = 'overspend_reset_month'").run();
    db.exec(sql);
    const { value, expected } = db
      .prepare(
        `SELECT value, strftime('%Y-%m-01', 'now', 'localtime', 'start of month', '+1 month') AS expected
           FROM app_settings WHERE key = 'overspend_reset_month'`
      )
      .get() as { value: string; expected: string };
    expect(value).toBe(expected);
  });

  it("keeps the first month it set when run again", () => {
    const db = createTestDb();
    db.exec(sql);
    expect(
      db.prepare("SELECT value FROM app_settings WHERE key = 'overspend_reset_month'").get()
    ).toEqual({ value: "2026-05-01" });
  });
});
