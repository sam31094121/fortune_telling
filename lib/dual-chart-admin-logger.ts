/**
 * 命盤製作紀錄已停用。
 * 不再保存姓名、生辰、性別、連線位址或瀏覽器資料。
 */

export interface AdminAuditEntry {
  id: string;
  timestamp: string;
}

export function recordDualChartAudit(): void {
  // 即時排盤只回傳結果，不寫入任何個人資料。
}

export function getAuditLog(_id: string): AdminAuditEntry | undefined {
  return undefined;
}

export function getAllAuditLogs(): AdminAuditEntry[] {
  return [];
}

export function pruneOldLogs(_days: number = 90): number {
  return 0;
}
