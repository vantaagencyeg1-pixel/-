import { Download } from 'lucide-react';
import { formatEgp, summarizeAccounting } from '../../lib/commerce';
import type { LedgerEntry } from '../../types/store';

export interface AccountingViewProps {
  entries: LedgerEntry[];
}

export function AccountingView({ entries }: AccountingViewProps) {
  const summary = summarizeAccounting(entries);

  const exportCsv = () => {
    const header = 'EntryID,OrderNumber,Channel,Type,GrossEGP,DiscountEGP,NetEGP,CogsEGP,PaymentMethod,Date\n';
    const rows = entries
      .map(
        (e) =>
          `${e.id},${e.orderNumber},${e.channel},${e.entryType},${e.grossEgp},${e.discountEgp},${e.netEgp},${e.cogsEgp},${e.paymentMethod},${e.createdAt}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `storeflow-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E2DFD8] bg-white p-4">
        <div>
          <h2 className="text-base font-semibold text-[#1A1917]">
            Accounting & General Ledger
          </h2>
          <p className="text-xs text-[#736D65]">
            Unified POS and Website revenue stream. Confirmed orders post once via idempotent ledger entries.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 border border-[#1A1917] px-4 py-2 text-xs font-medium text-[#1A1917] hover:bg-[#F3EFE8]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="border border-[#E2DFD8] bg-white p-4">
          <p className="text-xs text-[#736D65]">Net Revenue</p>
          <p className="font-mono-tabular mt-1 text-xl font-semibold text-[#1A1917]">
            {formatEgp(summary.netRevenueEgp)}
          </p>
        </div>
        <div className="border border-[#E2DFD8] bg-white p-4">
          <p className="text-xs text-[#736D65]">Gross Margin</p>
          <p className="font-mono-tabular mt-1 text-xl font-semibold text-[#3D5236]">
            {formatEgp(summary.grossMarginEgp)}
          </p>
        </div>
        <div className="border border-[#E2DFD8] bg-white p-4">
          <p className="text-xs text-[#736D65]">Website vs POS</p>
          <p className="font-mono-tabular mt-1 text-sm font-medium text-[#1A1917]">
            Web {formatEgp(summary.websiteRevenueEgp)} / POS {formatEgp(summary.posRevenueEgp)}
          </p>
        </div>
        <div className="border border-[#E2DFD8] bg-white p-4">
          <p className="text-xs text-[#736D65]">Total COGS & Refunds</p>
          <p className="font-mono-tabular mt-1 text-sm font-medium text-[#1A1917]">
            {formatEgp(summary.totalCogsEgp)} · {summary.refundsCount} reversals
          </p>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="overflow-x-auto border border-[#E2DFD8] bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2DFD8] bg-[#FAF8F4] text-[#736D65]">
              <th className="px-4 py-3 font-medium">Order</th>
              <th className="px-4 py-3 font-medium">Channel</th>
              <th className="px-4 py-3 font-medium">Entry Type</th>
              <th className="px-4 py-3 text-right font-medium">Gross</th>
              <th className="px-4 py-3 text-right font-medium">Discount</th>
              <th className="px-4 py-3 text-right font-medium">Net</th>
              <th className="px-4 py-3 text-right font-medium">COGS</th>
              <th className="px-4 py-3 font-medium">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0ECE3]">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-[#736D65]">
                  No accounting entries recorded yet. Complete a POS sale or confirm a website order.
                </td>
              </tr>
            ) : (
              entries.map((e) => (
                <tr key={e.id} className="hover:bg-[#FAF8F4]">
                  <td className="px-4 py-3 font-mono-tabular font-medium text-[#1A1917]">
                    {e.orderNumber}
                  </td>
                  <td className="px-4 py-3 uppercase text-[11px] text-[#736D65]">
                    {e.channel}
                  </td>
                  <td className="px-4 py-3 text-[#524C44]">{e.entryType}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular">
                    {formatEgp(e.grossEgp)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-[#736D65]">
                    {formatEgp(e.discountEgp)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono-tabular font-medium ${
                      e.netEgp < 0 ? 'text-[#9B2C2C]' : 'text-[#1A1917]'
                    }`}
                  >
                    {formatEgp(e.netEgp)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-[#736D65]">
                    {formatEgp(e.cogsEgp)}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[11px] text-[#736D65]">
                    {e.createdAt.slice(0, 10)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
