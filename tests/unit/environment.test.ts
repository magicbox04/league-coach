import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";

describe("실행 환경", () => {
  it("node:sqlite를 쓸 수 있다", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("CREATE TABLE t (v INTEGER)");
    db.prepare("INSERT INTO t (v) VALUES (?)").run(42);
    expect(db.prepare("SELECT v FROM t").get()).toEqual({ v: 42 });
    db.close();
  });
});
