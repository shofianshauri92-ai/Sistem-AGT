import React, { useEffect, useState } from 'react';
import {
  Building2,
  Save,
  ShieldCheck,
  MapPin,
  Phone,
  Mail,
  Globe,
  UserCheck,
  Sparkles,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useData } from '../../context/DataContext.tsx';
import { clampStr } from '../../lib/firebase.ts';

export const SchoolProfileModule: React.FC = () => {
  const { isAdmin } = useAuth();
  const { schoolProfile, updateSchoolProfile, pushToast } = useData();

  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: schoolProfile.name,
    shortName: schoolProfile.shortName,
    npsn: schoolProfile.npsn || '',
    level: schoolProfile.level || 'SMA Negeri',
    address: schoolProfile.address || '',
    region: schoolProfile.region,
    province: schoolProfile.province || '',
    postalCode: schoolProfile.postalCode || '',
    phone: schoolProfile.phone || '',
    email: schoolProfile.email || '',
    website: schoolProfile.website || '',
    principalName: schoolProfile.principalName || '',
    principalNip: schoolProfile.principalNip || '',
    motto: schoolProfile.motto || '',
    logoUrl: schoolProfile.logoUrl,
  });

  useEffect(() => {
    setForm({
      name: schoolProfile.name,
      shortName: schoolProfile.shortName,
      npsn: schoolProfile.npsn || '',
      level: schoolProfile.level || 'SMA Negeri',
      address: schoolProfile.address || '',
      region: schoolProfile.region,
      province: schoolProfile.province || '',
      postalCode: schoolProfile.postalCode || '',
      phone: schoolProfile.phone || '',
      email: schoolProfile.email || '',
      website: schoolProfile.website || '',
      principalName: schoolProfile.principalName || '',
      principalNip: schoolProfile.principalNip || '',
      motto: schoolProfile.motto || '',
      logoUrl: schoolProfile.logoUrl,
    });
  }, [schoolProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      pushToast('Hanya Admin Sekolah atau Super Admin yang dapat mengubah data sekolah.', 'error');
      return;
    }
    if (!form.name.trim() || !form.shortName.trim() || !form.region.trim()) {
      pushToast('Nama sekolah, nama singkat, dan kabupaten/kota wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateSchoolProfile({
        name: clampStr(form.name, 150),
        shortName: clampStr(form.shortName, 60),
        npsn: clampStr(form.npsn, 30),
        level: clampStr(form.level, 40),
        address: clampStr(form.address, 300),
        region: clampStr(form.region, 120),
        province: clampStr(form.province, 80),
        postalCode: clampStr(form.postalCode, 20),
        phone: clampStr(form.phone, 40),
        email: clampStr(form.email, 150),
        website: clampStr(form.website, 200),
        principalName: clampStr(form.principalName, 150),
        principalNip: clampStr(form.principalNip, 40),
        motto: clampStr(form.motto, 250),
        logoUrl: clampStr(form.logoUrl, 1000) || schoolProfile.logoUrl,
      });
      pushToast('Data dan profil sekolah berhasil diperbarui ke database pusat.');
    } catch {
      pushToast('Gagal menyimpan data sekolah. Periksa hak akses Admin Anda.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-600" />
            <span>Data & Profil Sekolah</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Identitas satuan pendidikan terpusat untuk kop laporan rapor, modul ajar, dan seluruh perangkat guru.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
          {isAdmin ? (
            <>
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                Mode Edit Admin Aktif
              </span>
            </>
          ) : (
            <>
              <Lock className="w-4 h-4 text-slate-400" />
              <span className="text-slate-500">Hanya Admin Sekolah yang dapat mengubah</span>
            </>
          )}
        </div>
      </div>

      {/* Live Preview Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row items-start md:items-center gap-5">
        <img
          src={form.logoUrl || schoolProfile.logoUrl}
          alt={form.name}
          referrerPolicy="no-referrer"
          className="w-20 h-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 bg-slate-50 shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-semibold">
              {form.level || 'Satuan Pendidikan'}
            </span>
            {form.npsn && (
              <span className="text-xs font-mono text-slate-500">NPSN: {form.npsn}</span>
            )}
          </div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white truncate">
            {form.name}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {form.address ? `${form.address}, ` : ''}{form.region}
            </span>
            {form.principalName && (
              <span className="inline-flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                Kepala Sekolah: <strong>{form.principalName}</strong>
              </span>
            )}
          </p>
          {form.motto && (
            <p className="text-xs italic text-slate-500 flex items-center gap-1 pt-0.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              “{form.motto}”
            </p>
          )}
        </div>
      </div>

      {/* Form / Details */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Nama Resmi Sekolah *</label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Singkatan / Nama Pendek *</label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={form.shortName}
              onChange={(e) => setForm({ ...form, shortName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">NPSN</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.npsn}
              onChange={(e) => setForm({ ...form, npsn: e.target.value })}
              placeholder="Contoh: 20217789"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono disabled:opacity-75"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Jenjang / Status</label>
            <select
              disabled={!isAdmin}
              value={form.level}
              onChange={(e) => setForm({ ...form, level: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            >
              {['SMA Negeri', 'SMA Swasta', 'SMK Negeri', 'SMK Swasta', 'SMP Negeri', 'SMP Swasta', 'MA / Madrasah'].map(
                (lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                )
              )}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Kode Pos</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.postalCode}
              onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <label className="block font-medium mb-1">Alamat Lengkap Sekolah</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Kabupaten / Kota *</label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={form.region}
              onChange={(e) => setForm({ ...form, region: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Provinsi</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.province}
              onChange={(e) => setForm({ ...form, province: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>
          <div>
            <label className="block font-medium mb-1 flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              Telepon Sekolah
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="(0264) ..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>

          <div>
            <label className="block font-medium mb-1 flex items-center gap-1">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              Email Sekolah
            </label>
            <input
              type="email"
              disabled={!isAdmin}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="info@sekolah.sch.id"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>
          <div>
            <label className="block font-medium mb-1 flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              Website Resmi
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">URL Logo Sekolah *</label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={form.logoUrl}
              onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Nama Kepala Sekolah</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.principalName}
              onChange={(e) => setForm({ ...form, principalName: e.target.value })}
              placeholder="Nama & Gelar Kepala Sekolah"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">NIP Kepala Sekolah</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.principalNip}
              onChange={(e) => setForm({ ...form, principalNip: e.target.value })}
              placeholder="19..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono disabled:opacity-75"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Motto / Visi Singkat</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.motto}
              onChange={(e) => setForm({ ...form, motto: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-75"
            />
          </div>
        </div>

        {isAdmin && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Data Sekolah'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
