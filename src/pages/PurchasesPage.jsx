import React, { useState } from 'react';
import { useData } from '../contexts/DataContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { Input, Select, Textarea } from '../components/ui/Input';
import StatusChip from '../components/ui/StatusChip';
import DataTable from '../components/shared/DataTable';
import { formatCurrency } from '../lib/calculationUtils';
import { Plus, Trash2, Eye, Edit2 } from 'lucide-react';

const EMPTY_ITEM = { variant_id: '', quantity: '', unit_purchase_price: '' };

export default function PurchasesPage() {
  const { data, addPurchaseBatch, updatePurchaseBatch, deletePurchaseBatch } = useData();

  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedBatchForView, setSelectedBatchForView] = useState(null);
  const [batchToDelete, setBatchToDelete] = useState(null);

  // Batch Form State
  const [batchDate, setBatchDate] = useState('');
  const [supplier, setSupplier] = useState('');
  const [batchStatus, setBatchStatus] = useState('Finalized');
  const [batchNotes, setBatchNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Items in batch
  const [batchItems, setBatchItems] = useState([{ ...EMPTY_ITEM }]);

  // Batch expenses (Shipping, Packaging, Freight, etc.)
  const [batchExpenses, setBatchExpenses] = useState([]);

  const activeDesigns = data.designs.filter(d => !d.archived_at);
  const designMap = new Map(data.designs.map(d => [d.id, d]));
  const categoryMap = new Map(data.categories.map(c => [c.id, c]));

  const activeVariants = data.variants
    .filter(v => !v.archived_at)
    .sort((a, b) => {
      const desA = designMap.get(a.design_id)?.name || '';
      const desB = designMap.get(b.design_id)?.name || '';
      return desA.localeCompare(desB) || String(a.size).localeCompare(String(b.size)) || String(a.color).localeCompare(String(b.color));
    });

  const designsWithoutVariants = activeDesigns.filter(
    d => !data.variants.some(v => v.design_id === d.id && !v.archived_at)
  );

  const openNewBatchModal = () => {
    setEditingBatch(null);
    setBatchDate(new Date().toISOString().slice(0, 10));
    setSupplier('');
    setBatchStatus('Finalized');
    setBatchNotes('');
    setBatchItems([{ ...EMPTY_ITEM }]);
    setBatchExpenses([]);
    setFormError('');
    setBatchModalOpen(true);
  };

  const openEditBatchModal = (batch) => {
    setEditingBatch(batch);
    setBatchDate(batch.batch_date || '');
    setSupplier(batch.supplier || '');
    setBatchStatus(batch.status === 'Draft' ? 'Draft' : 'Finalized');
    setBatchNotes(batch.notes || '');
    setBatchItems(
      batch.items?.length
        ? batch.items.map(it => ({
            id: it.id,
            variant_id: it.variant_id || '',
            quantity: String(it.quantity ?? ''),
            unit_purchase_price: String(it.unit_purchase_price ?? '')
          }))
        : [{ ...EMPTY_ITEM }]
    );
    setBatchExpenses(
      batch.expenses?.length
        ? batch.expenses.map(ex => ({
            id: ex.id,
            type: ex.type || '',
            amount: String(ex.amount ?? ''),
            notes: ex.notes || ''
          }))
        : []
    );
    setFormError('');
    setBatchModalOpen(true);
  };

  const handleAddItemRow = () => {
    setBatchItems(prev => [...prev, { ...EMPTY_ITEM }]);
  };

  const handleRemoveItemRow = (idx) => {
    setBatchItems(prev => prev.filter((_, i) => i !== idx));
  };

  const handleAddExpenseRow = () => {
    setBatchExpenses(prev => [...prev, { type: '', amount: '', notes: '' }]);
  };

  const handleRemoveExpenseRow = (idx) => {
    setBatchExpenses(prev => prev.filter((_, i) => i !== idx));
  };

  // Live totals calculation for form preview
  const totalQuantity = batchItems.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
  const totalPurchaseCost = batchItems.reduce((sum, it) => sum + ((Number(it.quantity) || 0) * (Number(it.unit_purchase_price) || 0)), 0);
  const totalExpenses = batchExpenses.reduce((sum, ex) => sum + (Number(ex.amount) || 0), 0);
  const totalLandedBatch = totalPurchaseCost + totalExpenses;
  const allocatedExpensePerPair = totalQuantity > 0 ? totalExpenses / totalQuantity : 0;

  const handleSaveBatch = (e) => {
    e.preventDefault();
    setFormError('');

    if (!supplier.trim()) {
      setFormError('Please enter a supplier name.');
      return;
    }
    if (!batchDate) {
      setFormError('Please select a batch date.');
      return;
    }
    if (
      batchItems.length === 0 ||
      batchItems.some(item => (
        !item.variant_id ||
        Number(item.quantity) < 1 ||
        item.unit_purchase_price === '' ||
        Number(item.unit_purchase_price) < 0
      ))
    ) {
      setFormError('Complete each product item with a variant, quantity (at least 1), and unit purchase price (0 or higher).');
      return;
    }
    if (
      batchExpenses.some(expense => (
        !expense.type ||
        expense.amount === '' ||
        Number(expense.amount) < 0
      ))
    ) {
      setFormError('Complete the type and amount (0 or higher) for each batch expense.');
      return;
    }

    const payload = {
      batch_date: batchDate,
      supplier: supplier.trim(),
      status: batchStatus,
      notes: batchNotes,
      expenses: batchExpenses.map(ex => ({
        ...(ex.id ? { id: ex.id } : {}),
        type: ex.type,
        amount: Number(ex.amount) || 0,
        notes: ex.notes
      })),
      items: batchItems.map(it => ({
        ...(it.id ? { id: it.id } : {}),
        variant_id: it.variant_id,
        quantity: Number(it.quantity) || 0,
        unit_purchase_price: Number(it.unit_purchase_price) || 0
      }))
    };

    if (editingBatch) {
      updatePurchaseBatch(editingBatch.id, payload);
    } else {
      addPurchaseBatch(payload);
    }

    setBatchModalOpen(false);
    setEditingBatch(null);
  };

  const batchesData = data.purchases.map(b => {
    const items = Array.isArray(b.items) ? b.items : [];
    const expenses = Array.isArray(b.expenses) ? b.expenses : [];
    const totalPairs = items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
    const totalBaseCost = items.reduce((sum, it) => sum + ((Number(it.quantity) || 0) * (Number(it.unit_purchase_price) || 0)), 0);
    const totalExp = expenses.reduce((sum, ex) => sum + (Number(ex.amount) || 0), 0);
    const totalLanded = totalBaseCost + totalExp;

    return {
      ...b,
      items,
      expenses,
      totalPairs,
      totalBaseCost,
      totalExp,
      totalLanded
    };
  });

  const columns = [
    { header: 'Batch Date', accessor: 'batch_date', width: '120px' },
    {
      header: 'Supplier',
      render: (r) => (
        <div>
          <div className="font-bold text-sm">{r.supplier}</div>
          <div className="text-xs text-muted">{r.notes || 'No batch notes'}</div>
        </div>
      )
    },
    {
      header: 'Total Pairs',
      align: 'center',
      render: (r) => <span className="font-bold">{r.totalPairs} pairs</span>
    },
    {
      header: 'Base Cost',
      align: 'right',
      render: (r) => formatCurrency(r.totalBaseCost)
    },
    {
      header: 'Batch Expenses',
      align: 'right',
      render: (r) => formatCurrency(r.totalExp)
    },
    {
      header: 'Total Landed Cost',
      align: 'right',
      render: (r) => <strong style={{ color: 'var(--ink)' }}>{formatCurrency(r.totalLanded)}</strong>
    },
    {
      header: 'Status',
      align: 'center',
      render: (r) => (
        <StatusChip
          status={r.status === 'Draft' ? 'pending' : 'completed'}
          label={r.status || 'Finalized'}
        />
      )
    },
    {
      header: 'Action',
      align: 'center',
      render: (r) => (
        <div className="flex flex-wrap justify-center gap-1">
          <Button
            size="sm"
            variant="default"
            onClick={() => {
              setSelectedBatchForView(r);
              setDetailModalOpen(true);
            }}
          >
            <Eye size={14} />
            <span>View</span>
          </Button>
          <Button
            size="sm"
            variant="default"
            onClick={() => openEditBatchModal(r)}
          >
            <Edit2 size={14} />
            <span>Edit</span>
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => setBatchToDelete(r)}
            aria-label={`Delete batch from ${r.supplier}`}
          >
            <Trash2 size={14} />
          </Button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="pos-title text-2xl" style={{ margin: 0 }}>Restock Purchase Batches</h1>
          <p className="text-sm text-muted font-bold" style={{ margin: '0.2rem 0 0 0' }}>
            Supplier Batches, Expense Allocation & Landed Cost Per Pair
          </p>
        </div>
        <Button variant="primary" onClick={openNewBatchModal}>
          <Plus size={18} />
          <span>New Purchase Batch</span>
        </Button>
      </div>

      <Card>
        <DataTable
          columns={columns}
          data={batchesData}
          searchKey="supplier"
          searchPlaceholder="Search by supplier or notes..."
          exportFileName="Jewels_Purchase_Batches"
          exportSheetName="Purchases"
        />
      </Card>

      {/* New / Edit Purchase Batch Modal */}
      <Modal
        isOpen={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={editingBatch ? `Edit Batch - ${editingBatch.supplier}` : 'Record New Restock Batch'}
        tape="blue"
        maxWidth="760px"
      >
        <form onSubmit={handleSaveBatch}>
          {formError && (
            <div
              role="alert"
              style={{
                background: 'var(--coral)',
                color: 'var(--ink)',
                border: '2px solid var(--ink)',
                borderRadius: '12px',
                padding: '0.6rem',
                marginBottom: '1rem',
                fontWeight: 800,
                fontSize: '0.85rem'
              }}
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-2">
            <Input
              label="Batch Date"
              type="date"
              required
              value={batchDate}
              onChange={(e) => setBatchDate(e.target.value)}
            />
            <Input
              label="Supplier / Workshop Name"
              required
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="e.g. Marikina Footwear Artisans"
            />
            <Select
              label="Batch Status"
              required
              value={batchStatus}
              onChange={(e) => setBatchStatus(e.target.value)}
            >
              <option value="Finalized">Finalized (Adds Stock)</option>
              <option value="Draft">Draft (Save Without Stock)</option>
            </Select>
          </div>

          <Textarea
            label="Batch Notes"
            value={batchNotes}
            onChange={(e) => setBatchNotes(e.target.value)}
            placeholder="Shipment tracker, batch invoice number..."
          />

          {/* Items Section */}
          <div style={{ background: 'var(--light-blue)', padding: '1rem', borderRadius: '14px', border: '2px solid var(--ink)', margin: '1rem 0' }}>
            <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
              <span className="font-bold text-sm">BATCH ITEMS (PAIRS & BASE UNIT PRICES)</span>
              <Button size="sm" variant="default" onClick={handleAddItemRow} type="button">
                <Plus size={14} /> Add Product Item
              </Button>
            </div>

            {designsWithoutVariants.length > 0 && (
              <div className="text-xs font-bold mb-2 p-2" style={{ background: 'var(--butter-soft)', border: '1.5px solid var(--ink)', borderRadius: '8px' }}>
                Designs with no variants yet (add a variant in Products &amp; Designs to restock):{' '}
                {designsWithoutVariants.map(d => d.name).join(', ')}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {batchItems.map((item, idx) => (
                <div key={idx} className="purchase-batch-item-row p-2" style={{ background: 'var(--paper)', borderRadius: '10px', border: '1.5px solid var(--ink)' }}>
                  <div className="purchase-batch-item-row__variant">
                    <Select
                      label="Sandal Variant"
                      required
                      searchable
                      searchPlaceholder="Search by category, design, size, or color..."
                      value={item.variant_id}
                      style={{ minHeight: '38px', fontSize: '0.85rem' }}
                      onChange={(e) => {
                        const updated = [...batchItems];
                        updated[idx].variant_id = e.target.value;
                        setBatchItems(updated);
                      }}
                    >
                      <option value="" disabled>Select a variant</option>
                      {activeVariants.map(v => {
                        const des = designMap.get(v.design_id);
                        const cat = des ? categoryMap.get(des.category_id) : null;
                        return (
                          <option key={v.id} value={v.id}>
                            {cat?.name ? `[${cat.name}] ` : ''}{des?.name || 'Design'} - Size {v.size} ({v.color})
                          </option>
                        );
                      })}
                    </Select>
                  </div>

                  <div className="purchase-batch-item-row__quantity">
                    <label className="pos-label text-xs">Quantity</label>
                    <input
                      type="number"
                      min="1"
                      className="pos-input"
                      style={{ minHeight: '38px', fontSize: '0.85rem' }}
                      value={item.quantity}
                      onChange={(e) => {
                        const updated = [...batchItems];
                        updated[idx].quantity = e.target.value;
                        setBatchItems(updated);
                      }}
                    />
                  </div>

                  <div className="purchase-batch-item-row__price">
                    <label className="pos-label text-xs">Unit Purchase Price</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="pos-input"
                      style={{ minHeight: '38px', fontSize: '0.85rem' }}
                      value={item.unit_purchase_price}
                      onChange={(e) => {
                        const updated = [...batchItems];
                        updated[idx].unit_purchase_price = e.target.value;
                        setBatchItems(updated);
                      }}
                    />
                  </div>

                  {batchItems.length > 1 && (
                    <Button
                      size="sm"
                      variant="danger"
                      type="button"
                      className="pos-btn--icon purchase-batch-item-row__remove"
                      style={{ width: '36px', height: '36px' }}
                      onClick={() => handleRemoveItemRow(idx)}
                      aria-label="Remove item row"
                    >
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Batch Expenses (Shipping, tags, etc.) */}
          <div style={{ background: 'var(--butter-soft)', padding: '1rem', borderRadius: '14px', border: '2px solid var(--ink)', marginBottom: '1rem' }}>
            <div className="flex justify-between items-center mb-2">
              <span className="font-bold text-sm">BATCH EXPENSES (ALLOCATED EQUALLY PER PAIR)</span>
              <Button size="sm" variant="default" onClick={handleAddExpenseRow} type="button">
                <Plus size={14} /> Add Batch Expense
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              {batchExpenses.map((exp, idx) => (
                <div key={idx} className="purchase-batch-expense-row p-2" style={{ background: 'var(--paper)', borderRadius: '10px', border: '1.5px solid var(--ink)' }}>
                  <div className="purchase-batch-expense-row__type">
                    <Select
                      label="Expense Type"
                      required
                      value={exp.type}
                      style={{ minHeight: '38px', fontSize: '0.85rem' }}
                      onChange={(e) => {
                        const updated = [...batchExpenses];
                        updated[idx].type = e.target.value;
                        setBatchExpenses(updated);
                      }}
                    >
                      <option value="" disabled>Select an expense type</option>
                      <option value="Shipping">Shipping</option>
                      <option value="Packaging">Packaging</option>
                      <option value="Tags & Boxes">Tags & Boxes</option>
                      <option value="Transportation">Transportation</option>
                      <option value="Freight Cargo">Freight Cargo</option>
                      <option value="Other">Other</option>
                    </Select>
                  </div>

                  <div className="purchase-batch-expense-row__amount">
                    <label className="pos-label text-xs">Amount (₱)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="pos-input"
                      style={{ minHeight: '38px', fontSize: '0.85rem' }}
                      value={exp.amount}
                      onChange={(e) => {
                        const updated = [...batchExpenses];
                        updated[idx].amount = e.target.value;
                        setBatchExpenses(updated);
                      }}
                    />
                  </div>

                  <div className="purchase-batch-expense-row__notes">
                    <label className="pos-label text-xs">Expense Notes</label>
                    <input
                      type="text"
                      className="pos-input"
                      style={{ minHeight: '38px', fontSize: '0.85rem' }}
                      value={exp.notes}
                      placeholder="e.g. Waybill #12345"
                      onChange={(e) => {
                        const updated = [...batchExpenses];
                        updated[idx].notes = e.target.value;
                        setBatchExpenses(updated);
                      }}
                    />
                  </div>

                  <Button
                    size="sm"
                    variant="danger"
                    type="button"
                    className="pos-btn--icon purchase-batch-expense-row__remove"
                    style={{ width: '36px', height: '36px', alignSelf: 'flex-end' }}
                    onClick={() => handleRemoveExpenseRow(idx)}
                    aria-label="Remove expense row"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Landed Cost Calculation Live Summary */}
          <div style={{ background: 'var(--mint-soft)', padding: '1rem', borderRadius: '14px', border: '2px solid var(--ink)', marginBottom: '1.25rem' }}>
            <div className="font-bold text-sm mb-1">LANDED COST SUMMARY</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold purchase-batch-summary">
              <div>Total Pairs: <span>{totalQuantity}</span></div>
              <div>Base Cost: <span>{formatCurrency(totalPurchaseCost)}</span></div>
              <div>Allocated Exp / Pair: <span>{formatCurrency(allocatedExpensePerPair)}</span></div>
              <div>Total Landed Batch: <span>{formatCurrency(totalLandedBatch)}</span></div>
            </div>
          </div>

          <div className="flex justify-end gap-2 purchase-batch-actions">
            <Button type="button" onClick={() => setBatchModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">
              {editingBatch
                ? `Save Changes (${formatCurrency(totalLandedBatch)})`
                : `${batchStatus === 'Draft' ? 'Save Draft' : 'Finalize & Save Batch'} (${formatCurrency(totalLandedBatch)})`}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Batch Details Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={`Batch Details - ${selectedBatchForView?.supplier || ''}`}
        tape="pink"
        maxWidth="680px"
      >
        {selectedBatchForView && (
          <div>
            <div className="flex flex-wrap justify-between items-center gap-2 text-sm font-bold mb-3 p-2" style={{ background: 'var(--light-blue)', borderRadius: '10px' }}>
              <span>Date: {selectedBatchForView.batch_date}</span>
              <StatusChip
                status={selectedBatchForView.status === 'Draft' ? 'pending' : 'completed'}
                label={selectedBatchForView.status || 'Finalized'}
              />
              <span>Total Landed: {formatCurrency(selectedBatchForView.totalLanded)}</span>
            </div>

            <div className="font-bold text-sm mb-2">ITEMS PURCHASED</div>
            <div className="pos-table-wrapper mb-4">
              <table className="pos-table">
                <thead>
                  <tr>
                    <th>Variant</th>
                    <th>Qty</th>
                    <th>Base Price</th>
                    <th>Allocated Exp</th>
                    <th>Landed Cost / Pair</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedBatchForView.items.map((it, i) => {
                    const v = data.variants.find(item => item.id === it.variant_id);
                    const des = v ? data.designs.find(d => d.id === v.design_id) : null;
                    return (
                      <tr key={i}>
                        <td className="font-bold">
                          {des?.name || 'Design'} (Size {v?.size || '?'}, {v?.color || '?'})
                        </td>
                        <td>{it.quantity} pairs</td>
                        <td>{formatCurrency(it.unit_purchase_price)}</td>
                        <td>{formatCurrency(it.allocated_expense)}</td>
                        <td className="font-bold" style={{ color: 'var(--ink)' }}>
                          {formatCurrency(it.landed_cost)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedBatchForView.expenses.length > 0 && (
              <div>
                <div className="font-bold text-sm mb-2">BATCH EXPENSES</div>
                <div className="flex flex-col gap-1 mb-4">
                  {selectedBatchForView.expenses.map((ex, i) => (
                    <div key={i} className="flex justify-between text-xs p-2" style={{ background: 'var(--paper)', border: '1px solid var(--ink)', borderRadius: '8px' }}>
                      <span className="font-bold">{ex.type}: {ex.notes || 'Expense'}</span>
                      <span className="font-bold">{formatCurrency(ex.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                variant="default"
                onClick={() => {
                  const target = selectedBatchForView;
                  setDetailModalOpen(false);
                  openEditBatchModal(target);
                }}
              >
                <Edit2 size={14} />
                <span>Edit Batch</span>
              </Button>
              <Button onClick={() => setDetailModalOpen(false)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(batchToDelete)}
        onClose={() => setBatchToDelete(null)}
        onConfirm={() => {
          if (batchToDelete) {
            deletePurchaseBatch(batchToDelete.id);
          }
        }}
        title="Delete Purchase Batch"
        message={
          batchToDelete
            ? `Permanently delete the batch from "${batchToDelete.supplier}" (${batchToDelete.batch_date})? This will also adjust stock and landed cost calculations.`
            : ''
        }
        confirmText="Delete Batch"
      />
    </div>
  );
}
