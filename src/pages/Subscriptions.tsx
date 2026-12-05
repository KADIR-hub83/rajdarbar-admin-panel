import { useState } from 'react';
import { api } from '../api';
import {
  Badge,
  Card,
  ErrorBox,
  Field,
  Modal,
  Pager,
  Table,
  fmtDT,
  fmtN,
  useAction,
  useApi,
  usePaged,
  useToast,
} from '../ui';

const money = (paise: any) =>
  `₹${(Number(paise ?? 0) / 100).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;

export default function Subscriptions() {
  const toast = useToast();
  const [tab, setTab] = useState<'plans' | 'payments'>('plans');
  const [edit, setEdit] = useState<any>(null);
  const [deletePlan, setDeletePlan] = useState<any>(null);

  const { f, setPage } = usePaged();

  const plansApi = useApi<any>('/subscriptions');
  const paymentsApi = useApi<any>(
    tab === 'payments' ? '/subscriptions/payments' : null,
    f
  );

  const plansData = plansApi.data;
  const plans = Array.isArray(plansData)
    ? plansData
    : plansData?.items ?? plansData?.plans ?? [];

  const payments = paymentsApi.data;
  const paymentRows = Array.isArray(payments)
    ? payments
    : payments?.items ?? [];

  const togglePlan = async (plan: any) => {
    try {
      await api.patch(`/subscriptions/${plan.id}/status`, {
        isActive: !plan.isActive,
      });
      toast(plan.isActive ? 'Plan deactivated' : 'Plan activated');
      plansApi.reload();
    } catch (e: any) {
      toast(e.message || 'Could not update plan', 'err');
    }
  };

  const removePlan = async () => {
    if (!deletePlan) return;
    try {
      await api.del(`/subscriptions/${deletePlan.id}`);
      toast('Subscription plan deleted');
      setDeletePlan(null);
      plansApi.reload();
    } catch (e: any) {
      toast(e.message || 'Could not delete plan', 'err');
    }
  };

  return (
    <div className="col">
      <div className="page-h">
        <div>
          <h1>Subscription Management</h1>
          <p>Manage non-gambling app subscriptions and payment records</p>
        </div>
        {tab === 'plans' && (
          <button className="btn primary" onClick={() => setEdit('new')}>
            + Create Plan
          </button>
        )}
      </div>

      <div className="tabs">
        <button
          className={tab === 'plans' ? 'on' : ''}
          onClick={() => setTab('plans')}
        >
          Subscription Plans
        </button>
        <button
          className={tab === 'payments' ? 'on' : ''}
          onClick={() => setTab('payments')}
        >
          Payment History
        </button>
      </div>

      {tab === 'plans' ? (
        <Card
          title="Available subscription plans"
          actions={
            <button className="btn sm" onClick={plansApi.reload}>
              Refresh
            </button>
          }
        >
          {plansApi.error ? (
            <ErrorBox msg={plansApi.error} retry={plansApi.reload} />
          ) : (
            <Table
              loading={plansApi.loading}
              rows={plans}
              empty="No subscription plans found"
              cols={[
                {
                  key: 'name',
                  label: 'Plan',
                  render: (p) => (
                    <div>
                      <b>{p.name}</b>
                      <div className="muted">{p.slug}</div>
                    </div>
                  ),
                },
                {
                  key: 'pricePaise',
                  label: 'Price',
                  align: 'right',
                  render: (p) => <b>{money(p.pricePaise)}</b>,
                },
                {
                  key: 'durationDays',
                  label: 'Duration',
                  align: 'center',
                  render: (p) => `${p.durationDays} days`,
                },
                {
                  key: 'isActive',
                  label: 'Status',
                  render: (p) => (
                    <Badge v={p.isActive ? 'active' : 'disabled'} />
                  ),
                },
                {
                  key: 'sortOrder',
                  label: 'Sort order',
                  align: 'center',
                },
                {
                  key: 'actions',
                  label: 'Actions',
                  render: (p) => (
                    <div className="row gap">
                      <button
                        className="btn sm"
                        onClick={() => setEdit(p)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn sm"
                        onClick={() => togglePlan(p)}
                      >
                        {p.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        className="btn sm danger"
                        onClick={() => setDeletePlan(p)}
                      >
                        Delete
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          )}
        </Card>
      ) : (
        <Card
          title="Subscription payment transactions"
          actions={
            <button className="btn sm" onClick={paymentsApi.reload}>
              Refresh
            </button>
          }
        >
          {paymentsApi.error ? (
            <ErrorBox msg={paymentsApi.error} retry={paymentsApi.reload} />
          ) : (
            <Table
              loading={paymentsApi.loading}
              rows={paymentRows}
              empty="No subscription payments found"
              cols={[
                {
                  key: 'txnid',
                  label: 'Transaction ID',
                  render: (p) => (
                    <code>{p.txnid ?? p.transactionId ?? '—'}</code>
                  ),
                },
                {
                  key: 'userId',
                  label: 'User',
                  render: (p) => (
                    <div>
                      <b>{p.username ?? p.userName ?? 'User'}</b>
                      <div className="muted">ID: {p.userId ?? '—'}</div>
                    </div>
                  ),
                },
                {
                  key: 'planName',
                  label: 'Plan',
                  render: (p) => p.planName ?? p.plan?.name ?? '—',
                },
                {
                  key: 'amountPaise',
                  label: 'Amount',
                  align: 'right',
                  render: (p) => money(p.amountPaise),
                },
                {
                  key: 'status',
                  label: 'Payment status',
                  render: (p) => <Badge v={p.status} />,
                },
                {
                  key: 'mihpayid',
                  label: 'PayU ID',
                  render: (p) => p.mihpayid ?? '—',
                },
                {
                  key: 'createdAt',
                  label: 'Date',
                  render: (p) => fmtDT(p.createdAt ?? p.created_at),
                },
              ]}
            />
          )}
          <Pager data={payments} onPage={setPage} />
        </Card>
      )}

      {edit && (
        <PlanForm
          plan={edit === 'new' ? null : edit}
          onClose={() => setEdit(null)}
          onDone={() => {
            setEdit(null);
            plansApi.reload();
          }}
        />
      )}

      {deletePlan && (
        <Modal
          title="Delete subscription plan?"
          onClose={() => setDeletePlan(null)}
        >
          <p>
            Are you sure you want to delete <b>{deletePlan.name}</b>?
          </p>
          <p className="muted">
            Existing payment history will be retained. This action removes the
            plan from active management.
          </p>
          <div className="row end gap">
            <button className="btn" onClick={() => setDeletePlan(null)}>
              Cancel
            </button>
            <button className="btn danger" onClick={removePlan}>
              Delete Plan
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function PlanForm({
  plan,
  onClose,
  onDone,
}: {
  plan: any;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const { run, busy } = useAction();

  const [v, setV] = useState({
    name: plan?.name ?? '',
    price: plan ? String(Number(plan.pricePaise ?? 0) / 100) : '',
    durationDays: String(plan?.durationDays ?? 30),
    description: plan?.description ?? '',
    benefits: Array.isArray(plan?.benefits)
      ? plan.benefits.join('\n')
      : '',
    sortOrder: String(plan?.sortOrder ?? 0),
  });

  const save = async () => {
    const price = Number(v.price);
    const days = Number(v.durationDays);

    if (!v.name.trim()) {
      toast('Plan name is required', 'err');
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      toast('Enter a valid plan price', 'err');
      return;
    }

    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      toast('Duration must be between 1 and 3650 days', 'err');
      return;
    }

    const body = {
      name: v.name.trim(),
      pricePaise: Math.round(price * 100),
      durationDays: days,
      description: v.description.trim(),
      benefits: v.benefits
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean),
      sortOrder: Number(v.sortOrder) || 0,
    };

    const ok = await run(
      async () => {
        if (plan) {
          await api.patch(`/subscriptions/${plan.id}`, body);
        } else {
          await api.post('/subscriptions', body);
        }
      },
      plan ? 'Subscription plan updated' : 'Subscription plan created'
    );

    if (ok) onDone();
  };

  return (
    <Modal
      title={plan ? 'Edit subscription plan' : 'Create subscription plan'}
      onClose={onClose}
    >
      <Field label="Plan name">
        <input
          value={v.name}
          onChange={(e) => setV({ ...v, name: e.target.value })}
          placeholder="Example: Monthly"
        />
      </Field>

      <div className="fgrid">
        <Field label="Price (₹)">
          <input
            type="number"
            min="1"
            step="0.01"
            value={v.price}
            onChange={(e) => setV({ ...v, price: e.target.value })}
            placeholder="99"
          />
        </Field>

        <Field label="Duration (days)">
          <input
            type="number"
            min="1"
            max="3650"
            value={v.durationDays}
            onChange={(e) =>
              setV({ ...v, durationDays: e.target.value })
            }
          />
        </Field>

        <Field label="Sort order">
          <input
            type="number"
            value={v.sortOrder}
            onChange={(e) =>
              setV({ ...v, sortOrder: e.target.value })
            }
          />
        </Field>
      </div>

      <Field label="Description">
        <textarea
          rows={2}
          value={v.description}
          onChange={(e) =>
            setV({ ...v, description: e.target.value })
          }
          placeholder="Describe this subscription"
        />
      </Field>

      <Field label="Benefits" hint="Enter one benefit per line">
        <textarea
          rows={4}
          value={v.benefits}
          onChange={(e) =>
            setV({ ...v, benefits: e.target.value })
          }
          placeholder={'Ad-free experience\nExtra app features'}
        />
      </Field>

      <div className="row end gap">
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn primary"
          disabled={busy}
          onClick={save}
        >
          {busy ? 'Saving…' : plan ? 'Save Changes' : 'Create Plan'}
        </button>
      </div>
    </Modal>
  );
}
