import { NextResponse, type NextRequest } from "next/server";
import { REPORT_FILES, parseRange, reportCsv, type ReportFile, type SalesReport } from "@/lib/admin/reports";
import { checkStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** CSV download of one report table (analytics.export). Totals only, no customer details. */
export async function GET(req: NextRequest) {
  const auth = await checkStaff("analytics.export");
  if (!auth.ok) return new NextResponse("Forbidden", { status: 403 });
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const file = (sp.file && sp.file in REPORT_FILES ? sp.file : "daily") as ReportFile;
  const { from, to } = parseRange(sp, Date.now());
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_sales_report", { p_from: from, p_to: to });
  if (error || !data) return new NextResponse("The report could not be built.", { status: 500 });
  return new NextResponse(reportCsv(file, data as SalesReport), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename=fabriklo-${file}-${from}-to-${to}.csv`, "Cache-Control": "no-store" },
  });
}
