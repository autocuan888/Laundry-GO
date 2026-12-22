import Nav from './Nav';
import { getSettings, imgUrl } from '../lib/settings';

export default async function Shell({ me, children }) {
  const S = await getSettings();
  const own = me.role === 'Pemilik';
  return (
    <div className="app">
      <aside id="side">
        <div className="bn">{S.business_name}</div>
        <div className="prof">
          <div className="av"><img src={imgUrl(S, 'avatar', '/img/av.webp')} alt="" /></div>
          <div className="hi">Hai, {String(me.name).split(' ')[0]}! 👋</div>
          <span className="pill ok">{me.role}</span>
        </div>
        {!own && me.branch_name && <div className="gb">📍 {me.branch_name}</div>}
        <Nav role={me.role} />
        <div className="sbc"><img src="/img/side.webp" alt="" /><a className="btn" href="/kasir">Terima Order</a></div>
      </aside>
      <section className="cn">{children}</section>
    </div>
  );
}
