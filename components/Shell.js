import Nav from './Nav';
import { getSettings, imgUrl } from '../lib/settings';
import { HAS_ART } from '../lib/art';

export default async function Shell({ me, children }) {
  const S = await getSettings();
  const own = me.role === 'Pemilik';
  const av = imgUrl(S, 'avatar', HAS_ART ? '/img/av.webp' : null);
  return (
    <div className="app">
      <aside id="side">
        <div className="bn">{S.business_name}</div>
        <div className="prof">
          <div className="av">{av ? <img src={av} alt="" /> : <span className="ini">{String(me.name).charAt(0).toUpperCase()}</span>}</div>
          <div className="hi">Hai, {String(me.name).split(' ')[0]}! 👋</div>
          <span className="pill ok">{me.role}</span>
        </div>
        {!own && me.branch_name && <div className="gb">📍 {me.branch_name}</div>}
        <Nav role={me.role} />
        {HAS_ART && <div className="sbc"><img src="/img/side.webp" alt="" /><a className="btn" href="/kasir">Terima Order</a></div>}
      </aside>
      <section className="cn">{children}</section>
    </div>
  );
}
