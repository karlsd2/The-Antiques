import { useState } from "react";
import type { Transaction } from "../types";

export function TransactionHistory({ records }: { records: Transaction[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("All");
  const [status, setStatus] = useState("All");

  const statuses = [...new Set(records.map((record) => record.status))].sort();
  const visible = records.filter(
    (record) =>
      (kind === "All" || record.kind === kind) &&
      (status === "All" || record.status === status) &&
      `${record.id} ${record.buyer} ${record.seller} ${record.description}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  );

  return (
    <section className="table-card transaction-history">
      <div className="panel-heading">
        <div>
          <h2>Transaction history</h2>
          <span>Review buyer purchases and seller payout requests</span>
        </div>
      </div>

      <div className="table-tools">
        <div className="tool-field">
          <label>Search transactions</label>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buyer, seller, item or ID"
          />
        </div>

        <div className="tool-field">
          <label>Type</label>
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="All">All types</option>
            <option>Purchase</option>
            <option>Payout</option>
          </select>
        </div>

        <div className="tool-field">
          <label>Status</label>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="All">All statuses</option>
            {statuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </div>
      </div>

      <p className="table-status">
        {visible.length} of {records.length} records
      </p>

      {visible.length === 0 && (
        <div className="empty-state">No transactions match these filters.</div>
      )}

      <div className="transaction-table">
        <div className="transaction-row transaction-head">
          <div>Item</div>
          <div>Buyer</div>
          <div>Seller</div>
          <div>Date</div>
          <div>Amount</div>
          <div>Status</div>
        </div>
        {visible.map((record, index) => (
          <div className="transaction-row" key={`${record.id}-${index}`}>
            <div>
              <strong>{record.description}</strong>
              <small>{record.id} · {record.kind}</small>
            </div>
            <div>{record.buyer || "Not applicable"}</div>
            <div>{record.seller}</div>
            <div>{record.date}</div>
            <div>{record.amount}</div>
            <div>{record.status}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
