import { useEffect, useState } from 'react';
import { api } from '../api';
import { Card, useToast } from '../ui';

export function WithdrawAmounts() {
  const [list, setList] = useState<number[]>([]);
  const [val, setVal] = useState('');
  const toast = useToast();
  useEffect(() => { api.get('/withdraw-amounts').then((d: any) => setList(d.amounts)).catch((e) => toast(e.message, 'err')); }, []);

  const save = async (amounts: number[]) => {
    try {
      const d: any = await api.post('/withdraw-amounts', { amounts });
      setList(d.amounts); setVal(''); toast('Saved');
    } catch (e: any) { toast(e.message, 'err'); }
  };

  return (
    <Card>
      <b>Withdrawal amounts (user ko yahi dikhenge)</b>
      <div className="row gap wrap">
        {list.map((n) => <button key={n} className="btn sm" onClick={() => save(list.filter((x) => x !== n))}>₹{n} ✕</button>)}
        <input type="number" value={val} placeholder="300" onChange={(e) => setVal(e.target.value)} style={{ width: 120 }} />
        <button className="btn sm primary" disabled={!val} onClick={() => save([...list, Number(val)])}>Add</button>
      </div>
    </Card>
  );
}