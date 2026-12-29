import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fmtDotDate } from '../billing';
import { ScmLogo } from '../components/Letterhead';
import { shareElementAsPdf } from '../lib/sharePdf';
import { money } from '../rates';
import { useStore } from '../store';

export default function ChallanPrint() {
  const { id } = useParams();
  const { data } = useStore();
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState('');
  const sheetRef = useRef<HTMLElement>(null);

  const trip = data.trips.find((t) => t.id === id);
  if (!trip) {
    return (
      <p className="empty">
        Trip challan not found. <Link to="/trips">Back to Trips & Challans</Link>
      </p>
    );
  }

  const customer = data.customers.find((c) => c.id === trip.customerId);
  const vehicle = data.vehicles.find((v) => v.id === trip.vehicleId);
  const company = data.company;
  const phoneLines = company.phones.split(',').map((s) => s.trim()).filter(Boolean);
  const addressLines = (customer?.address ?? '').split('\n').filter(Boolean);
  const formattedTotal = Number.isInteger(trip.total)
    ? String(trip.total)
    : trip.total.toFixed(2);
  const vehicleTitle = vehicle ? `${vehicle.make} ${vehicle.model}`.toUpperCase() : 'VEHICLE';
  const b = trip.breakdown;

  const handleSharePdf = async () => {
    if (!sheetRef.current || sharing) return;
    setSharing(true);
    setShareNote('');
    try {
      const result = await shareElementAsPdf(
        sheetRef.current,
        `Trip-Challan-${trip.challanNo}.pdf`,
        `Trip Challan ${trip.challanNo}`,
        `${company.name} — Trip Challan ${trip.challanNo} (Rs.${formattedTotal})`,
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
        <Link className="button" to="/trips">Back to Trips</Link>
        <label className="check-row">
          <input
            type="checkbox"
            checked={showBreakdown}
            onChange={(e) => setShowBreakdown(e.target.checked)}
          />
          Show charge breakdown
        </label>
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

      <article ref={sheetRef} className="doc-sheet challan-sheet">
        <header className="ch-header">
          <div className="ch-logo-cell">
            <ScmLogo size={92} />
          </div>
          <div className="ch-title-cell">
            <div className="ch-company">{company.name}</div>
            <div className="ch-address">{company.address}</div>
          </div>
          <div className="ch-phone-cell">
            {phoneLines.map((p, i) => (
              <div key={p}>{i === 0 ? `Cell : ${p}` : p}</div>
            ))}
          </div>
        </header>

        <div className="ch-tax-bar">
          <span>PAN : {company.pan}</span>
          <span>GSTIN : {company.gstin}</span>
        </div>

        <section className="ch-to-band">
          <div className="ch-to-heading">
            <span className="ch-to-label">To</span>
            <h1 className="ch-doc-title">TRIP CHALLAN</h1>
            <span />
          </div>
          <div className="ch-meta-grid">
            <div className="ch-customer">
              <div className="ch-cust-name">{customer?.name ?? 'Customer'}</div>
              {addressLines.map((line, i) => <div key={i}>{line}</div>)}
            </div>
            <table className="ch-sno-table">
              <tbody>
                <tr>
                  <td><strong>S. No.</strong></td>
                  <td>: <strong>{trip.challanNo}</strong></td>
                </tr>
                <tr>
                  <td>Date</td>
                  <td>: {fmtDotDate(trip.date)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="ch-vehicle-line">{vehicleTitle}</div>
        </section>

        <section className="ch-route-box">
          <div className="ch-stops">
            {trip.stops.map((stop, idx) => (
              <div key={idx}>
                {idx > 0 && <div className="ch-stop-sep">To</div>}
                <div className="ch-stop-name">{stop}</div>
              </div>
            ))}
          </div>

          {showBreakdown && (
            <div className="ch-breakdown">
              <div>
                <span>Base rate</span>
                <span>{money(b.baseRate)}</span>
              </div>
              {(b.mode === 'km' || b.mode === 'both') && (
                <div>
                  <span>
                    Distance: {b.actualKm} km (incl. {b.includedKm} km
                    {b.extraKm > 0 ? `, extra ${b.extraKm} km × ${money(b.extraPerKm)}` : ''})
                  </span>
                  <span>{money(b.extraKmCharge)}</span>
                </div>
              )}
              {(b.mode === 'hourly' || b.mode === 'both') && (
                <div>
                  <span>
                    Duration: {b.actualHours} hr (incl. {b.includedHours} hr
                    {b.extraHours > 0 ? `, extra ${b.extraHours} hr × ${money(b.extraPerHour)}` : ''})
                  </span>
                  <span>{money(b.extraHourCharge)}</span>
                </div>
              )}
            </div>
          )}

          <div className="ch-payment-label">PAYMENT DETAILS</div>
        </section>

        <section className="ch-amount-box">
          <span className="ch-amount">Rs.{formattedTotal}</span>
        </section>

        <footer className="ch-sign-box">
          <div className="ch-for">
            For <span className="ch-for-name">{company.name}</span>
          </div>
          <div className="ch-sign-space" />
          <div className="ch-sign-label">{company.challanSignatory}</div>
        </footer>

        <div className="lh-footer ch-lh-footer">
          <div>{company.address}</div>
          <div>
            Cell: {company.phones} &nbsp;&nbsp; E-mail: {company.email}
          </div>
        </div>
      </article>
    </div>
  );
}
