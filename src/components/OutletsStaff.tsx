"use client";

import { PLAN_DEFINITIONS } from "../domain/plans";
import { shortDate, type State } from "../types";

export default function OutletsStaff({
  state,
  execute,
}: {
  state: State;
  execute: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const def = PLAN_DEFINITIONS[state.settings.plan];

  return (
    <div className="grid-2">
      <section className="panel">
        <div className="section-head">
          <h2>Outlet Usaha</h2>
          <span className="badge badge-business tabular">
            {state.outlets.length} / {def.maxOutlets}
          </span>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            if (
              await execute({
                action: "outlet_create",
                name: f.get("name"),
                address: f.get("address"),
              })
            ) {
              form.reset();
            }
          }}
        >
          <label>
            Nama outlet baru
            <input name="name" required placeholder="mis. Cabang Kemang" />
          </label>
          <label>
            Alamat (opsional)
            <input name="address" placeholder="Jl. Kemang Raya No. 12" />
          </label>
          <button className="primary">Tambah Outlet</button>
        </form>

        <div style={{ marginTop: 18 }}>
          {state.outlets.map((o) => (
            <div className="cart-line" key={o.id}>
              <div>
                <b>{o.name}</b>
                <small>{o.address || "Outlet aktif"}</small>
              </div>
              {o.is_default ? <span className="badge badge-pro">Utama</span> : null}
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <h2>Akun Pegawai / Kasir</h2>
          <span className="badge badge-business tabular">
            {state.staff.length} / {def.maxStaff}
          </span>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            if (
              await execute({
                action: "staff_create",
                displayName: f.get("displayName"),
                username: f.get("username"),
                password: f.get("password"),
              })
            ) {
              form.reset();
            }
          }}
        >
          <label>
            Nama kasir
            <input name="displayName" required placeholder="Siti Rahma" />
          </label>
          <div className="form-grid-2">
            <label>
              Username login kasir
              <input name="username" required placeholder="kasirsiti" />
            </label>
            <label>
              Password awal
              <input name="password" type="password" minLength={6} required />
            </label>
          </div>
          <button className="primary">Buat Akun Kasir</button>
        </form>

        <div style={{ marginTop: 18 }}>
          {state.staff.map((m) => (
            <div className="cart-line" key={m.id}>
              <div>
                <b>{m.display_name}</b>
                <small className="mono">
                  {m.username} · {m.role === "owner" ? "Pemilik" : "Kasir"} · Masuk:{" "}
                  {shortDate(m.last_login_at)}
                </small>
              </div>
              {m.role === "owner" ? (
                <span className="badge badge-pro">Pemilik</span>
              ) : (
                <button
                  type="button"
                  className="sm"
                  onClick={() => execute({ action: "staff_toggle", userId: m.id })}
                >
                  {m.is_active ? "Nonaktifkan" : "Aktifkan"}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
