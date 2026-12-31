import { useState } from 'react';
import AdminAppLayout from '../layouts/AdminAppLayout';
import TransactionHistoryPage from '../../pages/TransactionHistoryPage';
import AdminFinanceSuitePage from './AdminFinanceSuitePage';

export default function AdminTransactionsPage() {
  const [showBackendLedger, setShowBackendLedger] = useState(false);

  if (showBackendLedger) {
    return (
      <div>
        <div
          style={{
            background: '#FFFDF7',
            borderBottom: '1px solid #E9E1D0',
            padding: '10px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 700, color: '#8A6D1B' }}>
            Viewing Live Backend Transaction Ledger
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowBackendLedger(false)}
          >
            ← Back to Finance &amp; Accounts Suite
          </button>
        </div>
        <TransactionHistoryPage LayoutComponent={AdminAppLayout} />
      </div>
    );
  }

  return (
    <AdminFinanceSuitePage
      onSwitchToBackendLedger={() => setShowBackendLedger(true)}
    />
  );
}
