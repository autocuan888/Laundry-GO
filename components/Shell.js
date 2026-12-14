import Nav from './Nav';

export default function Shell({ me, children }) {
  const own = me.role === 'Pemilik';
  return (
    <div className="app">
      <aside id="side">
        <div className="prof">
          <div className="av"><img src="/img/av.webp" alt="" /></div>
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
