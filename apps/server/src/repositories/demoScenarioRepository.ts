import type { DemoScenario } from "@fund-explainer/shared";
import { getDb } from "../database/connection";

export class DemoScenarioRepository {
  getDefault(): DemoScenario | null {
    const db = getDb();
    const row = db.prepare(
      "SELECT * FROM demo_scenarios WHERE enabled = 1 ORDER BY id LIMIT 1"
    ).get() as Record<string, unknown> | undefined;
    
    if (!row) return null;
    
    return {
      id: row.id as number,
      name: row.name as string,
      description: row.description as string,
      demoDate: row.demo_date as string,
      holdings: JSON.parse((row.holdings_json as string) || "[]"),
      enabled: (row.enabled as number) === 1,
    };
  }
}
