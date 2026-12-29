import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { amountInWords, fmtDotDate, fmtShortDate } from '../billing';
import { Letterhead } from '../components/Letterhead';
import { shareElementAsPdf } from '../lib/sharePdf';
import { useStore } from '../store';

export default function InvoicePrint() {
  const { id } = useParams();
  const { data } = useStore();
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState('');
  const sheetRef = useRef<HTMLDivElement>(null);

  const invoice = data.invoices.find((inv) => inv.id === id);
  if (!invoice) {
    return (
      <p className="empty">
        Bill not found. <Link to="/invoices">Back to Monthly Invoices</Link>
      </p>
    );
  }

  const customer = data.customers.find((c) => c.id === invoice.customerId);
  const trips = invoice.tripIds
    .map((tid) => data.trips.find((t) => t.id === tid))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .sort((a, b) => a.date.localeCompare(b.date) || a.challanNo.localeCompare(b.challanNo));

  const grandTotal = trips.reduce((sum, t) => sum + t.total, 0);
  const words = amountInWords(grandTotal);
  const addressLines = (customer?.address ?? '').split('\n').filter(Boolean);
  const periodBanner = `${invoice.unitLabel ? `${invoice.unitLabel} ` : ''}(${fmtDotDate(invoice.periodFrom)} - ${fmtDotDate(invoice.periodTo)})`;

  const handleSharePdf = async () => {
    if (!sheetRef.current || sharing) return;
    setSharing(true);
    setShareNote('');
    try {
      const result = await shareElementAsPdf(
        sheetRef.current,
        `Bill-${invoice.billNo}.pdf`,
        `Bill #${invoice.billNo}`,
        `${data.company.name} — Bill #${invoice.billNo} (Rs.${grandTotal.toFixed(2)})`,
      );
      if (result === 'downloaded') {
        setShareNote('PDF downloaded. Attach it in WhatsApp Web.');
      }
    } catch {
      setShareNote('Could not generate PDF. Try Print / Save PDF.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="print-page-wrap">
      <div className="print-toolbar no-print">
        <Link className="button" to="/invoices">Back to Invoices</Link>
        <div className="row">
          <button type="button" disabled={sharing} onClick={handleSharePdf}>
            {sharing ? 'Preparing PDF…' : 'Share PDF'}
          </button>
          <button type="button" className="primary" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </div>
        {shareNote && <p className="muted" role="status" style={{ width: '100%' }}>{shareNote}</p>}
      </div>

      <div ref={sheetRef} style={{ width: 'min(210mm, 100%)' }}>
      <Letterhead company={data.company}>
        <div className="inv-top-grid">
          <div className="inv-customer">
            <div><strong>M/s. {customer?.name ?? 'Customer'},</strong></div>
            {addressLines.map((line, i) => <div key={i}>{line}</div>)}
            {customer?.gstin && <div>GSTIN : {customer.gstin}</div>}
          </div>
          <div className="inv-meta">
            <div>Date : {fmtDotDate(invoice.date)}</div>
            <div>Bill No.: <strong>{invoice.billNo}</strong></div>
          </div>
        </div>

        <h1 className="inv-bill-title">BILL</h1>

        <table className="inv-table">
          <thead>
            <tr>
              <th colSpan={4} className="inv-banner">{invoice.vehicleLabel}</th>
            </tr>
            <tr>
              <th colSpan={4} className="inv-subbanner">{periodBanner}</th>
            </tr>
            <tr>
              <th className="col-sno">S.No.</th>
              <th className="col-date">Date</th>
              <th className="col-challan">Trip Challan No.</th>
              <th className="col-amt">Amount</th>
            </tr>
          </thead>
          <tbody>
            {trips.map((t, idx) => (
              <tr key={t.id}>
                <td className="center">{idx + 1}</td>
                <td className="center">{fmtShortDate(t.date)}</td>
                <td className="center">{t.challanNo}</td>
                <td className="num">{t.total.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} className="center"><strong>TOTAL</strong></td>
              <td className="num"><strong>{grandTotal.toFixed(2)}</strong></td>
            </tr>
          </tfoot>
        </table>

        <p className="inv-words">({words})</p>
        <p className="inv-rcm">{invoice.rcmText || data.company.rcmText}</p>
        <p className="inv-thanks">Thanking You,</p>

        <div className="inv-sign">
          <div className="inv-for">For <strong>{data.company.name.toUpperCase()}</strong></div>
          <div className="inv-sign-space" />
          <div className="inv-sign-label">{data.company.billSignatory}</div>
        </div>
      </Letterhead>
      </div>
    </div>
  );
}
