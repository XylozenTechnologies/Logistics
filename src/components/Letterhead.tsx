import type { ReactNode } from 'react';
import type { CompanyProfile } from '../billing';

/** Official SCM logo from public/images/logo.png. */
export function ScmLogo({ size = 96 }: { size?: number }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}images/logo.png`}
      alt="Swaathi Cargo Movers logo"
      width={size}
      className="scm-logo"
    />
  );
}

/** A4 company letterhead matching public/images/letterpad.png. */
export function Letterhead({ company, children }: { company: CompanyProfile; children: ReactNode }) {
  return (
    <article className="doc-sheet letterhead">
      <header className="lh-header">
        <div className="lh-brand-row">
          <ScmLogo size={96} />
          <div className="lh-company-name">{company.name}</div>
        </div>
        <div className="lh-meta-row">
          <span>PAN : {company.pan}</span>
          <span>GSTIN: {company.gstin}</span>
        </div>
      </header>

      <div className="lh-body">{children}</div>

      <footer className="lh-footer">
        <div>{company.address}</div>
        <div>
          Cell: {company.phones} &nbsp;&nbsp; E-mail: {company.email}
        </div>
      </footer>
    </article>
  );
}
