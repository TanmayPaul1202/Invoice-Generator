import { useState } from 'react';
import { Input, Modal, useForm, useUi } from '../ui';
import { save } from '../lib/db';
import { uid } from '../lib/documents';
import { STATE_LIST, gstinError } from '../lib/gst';

export const blankParty = (kind) => ({ id: uid(), kind, name: '', email: '', phone: '', gstin: '', address: '', city: '', pin: '', state: '', country: 'India', notes: '' });
export function PartyForm({ party, onClose, onSaved }) {
  const [v, set, setV] = useForm(party); const [tried, setTried] = useState(false); const { toast } = useUi(); const gerr = gstinError(v.gstin); const label = v.kind === 'client' ? 'client' : 'vendor';
  const submit = async () => { setTried(true); if (!v.name.trim() || gerr) return; const row = { ...v, name: v.name.trim(), gstin: v.gstin.trim().toUpperCase() }; await save('parties', row, party.name ? `Updated ${label}` : `Added ${label}`); toast(`${row.name} saved`); onSaved?.(row); onClose(); };
  const gst = (x) => { const g = x.toUpperCase().replace(/\s/g, ''); setV((o) => ({ ...o, gstin: g, state: g.length === 15 && !gstinError(g) ? g.slice(0, 2) : o.state })); };
  return <Modal title={party.name ? `Edit ${label}` : `New ${label}`} onClose={onClose} onSubmit={submit} yes="Save"><div className="grid"><Input className="c12" label="Name" autoFocus value={v.name} onChange={set('name')} error={tried && !v.name.trim() && 'Enter a name'} /><Input className="c6" label="Email" type="email" value={v.email} onChange={set('email')} /><Input className="c6" label="Phone" type="tel" value={v.phone} onChange={set('phone')} />{v.country === 'India' && <Input className="c12" label="GSTIN (optional)" value={v.gstin} onChange={gst} error={v.gstin && (tried || v.gstin.length >= 15) && gerr} hint="Fills in the state for you" />}<Input className="c12" label="Address" value={v.address} onChange={set('address')} /><Input className="c4" label="City" value={v.city} onChange={set('city')} /><Input className="c4" label="PIN or postcode" value={v.pin} onChange={set('pin')} /><Input className="c4" label="Country" value={v.country} onChange={set('country')} />{v.country === 'India' && <Input className="c12" label="State" value={v.state} onChange={set('state')} options={[['', 'Choose a state'], ...STATE_LIST]} />}</div></Modal>;
}
