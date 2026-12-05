import { Card, Badge, ErrorBox, Pager, Spinner, Table, fmtDT, useApi, usePaged } from '../ui';

export default function BankVerification() {
  const { f, setPage } = usePaged({ pageSize: 20 });
  const { data, loading, error, reload } = useApi(
    '/users/bank-verification',
    f,
    { live: true },
  );

  if (loading && !data) return <Spinner />;

  if (error && !data) {
    return <ErrorBox msg={error} retry={reload} />;
  }

  const requests = data?.items ?? [];

  return (
    <div className="col">
      <div className="page-h">
        <div>
          <h1>Bank / UPI Verification</h1>
          <p>Review user ownership verification requests.</p>
        </div>
      </div>

      <div className="grid g3">
        <Card title="Total requests">
          <h2>{data?.total ?? 0}</h2>
        </Card>

        <Card title="Provider setup required">
          <h2>
            {requests.filter(
              (r: any) => r.status === 'provider_setup_required',
            ).length}
          </h2>
        </Card>

        <Card title="Verified requests">
          <h2>
            {requests.filter((r: any) => r.verified === true).length}
          </h2>
        </Card>
      </div>

      <Card title="Verification requests">
        {error && <p className="muted">{error}</p>}

        <Table
          loading={loading}
          rows={requests}
          empty="No bank or UPI verification requests found."
          cols={[
            {
              key: 'id',
              label: 'Request ID',
            },
            {
              key: 'user_id',
              label: 'User ID',
            },
            {
              key: 'username',
              label: 'Username',
              render: (r: any) => (
                <div>
                  <b>{r.username}</b>
                  {r.full_name && (
                    <small className="muted" style={{ display: 'block' }}>
                      {r.full_name}
                    </small>
                  )}
                </div>
              ),
            },
            {
              key: 'method',
              label: 'Method',
              render: (r: any) =>
                r.method === 'upi' ? 'UPI' : 'Bank account',
            },
            {
              key: 'status',
              label: 'Status',
              render: (r: any) => <Badge v={r.status} />,
            },
            {
              key: 'consent_at',
              label: 'Consent date',
              render: (r: any) => fmtDT(r.consent_at),
            },
            {
              key: 'created_at',
              label: 'Requested',
              render: (r: any) => fmtDT(r.created_at),
            },
            {
              key: 'verified',
              label: 'Ownership',
              render: (r: any) => (
                <Badge v={r.verified ? 'verified' : 'not verified'} />
              ),
            },
          ]}
        />

        <Pager data={data} onPage={setPage} />
      </Card>

      <Card title="Verification policy">
        <p className="muted">
          Requests are recorded with user consent. Provider ownership
          verification is not active yet. Administrators cannot manually
          mark a bank account or UPI ID as verified.
        </p>
      </Card>
    </div>
  );
}