'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogoBancoNacion } from '@/components/LogoBancoNacion';
import { UserIcon } from '@/components/Icons';
import { SupabaseUserRepository } from '@/infrastructure/repositories/supabase-user-repository';

function RegistroContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const redirectParam = searchParams.get('redirect');
  const tramiteIdParam = searchParams.get('tramiteId');
  const agenciaIdParam = searchParams.get('agenciaId');

  const [dni, setDni] = useState('');
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildAuthQueryString = () => {
    const params = new URLSearchParams();
    if (redirectParam) params.set('redirect', redirectParam);
    if (tramiteIdParam) params.set('tramiteId', tramiteIdParam);
    if (agenciaIdParam) params.set('agenciaId', agenciaIdParam);
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  };

  const buildPostRegisterUrl = () => {
    // Un cliente recién creado siempre va a agendar su cita (respetando trámite/agencia si venía preseleccionado)
    const baseTarget =
      redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('/admin') && !redirectParam.startsWith('/ventanilla')
        ? redirectParam
        : '/agendar';

    const params = new URLSearchParams();
    if (tramiteIdParam) params.set('tramiteId', tramiteIdParam);
    if (agenciaIdParam) params.set('agenciaId', agenciaIdParam);
    const qs = params.toString();

    if (!qs) return baseTarget;
    return baseTarget.includes('?') ? `${baseTarget}&${qs}` : `${baseTarget}?${qs}`;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanDni = dni.trim();
    if (!/^\d{8}$/.test(cleanDni)) {
      setErrorMsg('El DNI debe tener exactamente 8 dígitos numéricos.');
      return;
    }

    if (password.trim().length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Las contraseñas ingresadas no coinciden.');
      return;
    }

    setLoading(true);

    try {
      const userRepo = new SupabaseUserRepository();
      const createdClient = await userRepo.registerClientAccount({
        dni: cleanDni,
        nombres,
        apellidos,
        correo,
        telefono,
        password,
      });

      const sessionData = {
        authenticated: true,
        id_usuario: createdClient.id_usuario,
        dni: createdClient.dni,
        email: createdClient.correo,
        nombres: createdClient.nombres,
        apellidos: createdClient.apellidos,
        nombre: createdClient.nombre_completo || `${createdClient.nombres} ${createdClient.apellidos}`.trim(),
        telefono: createdClient.telefono,
        id_rol: 1,
        rol_nombre: 'Cliente',
        role: 'CLIENTE',
        id_agencia: null,
        agencia_nombre: null,
      };

      localStorage.setItem('bn_user_session', JSON.stringify(sessionData));
      window.dispatchEvent(new Event('bn_session_change'));

      router.push(buildPostRegisterUrl());
    } catch (err: any) {
      setErrorMsg(err?.message || 'Ocurrió un error al crear tu cuenta de cliente. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 py-8 selection:bg-red-600 selection:text-white">
      <div className="mb-6">
        <Link href="/">
          <LogoBancoNacion showSubtitle={true} className="h-14" />
        </Link>
      </div>

      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-7 sm:p-9 shadow-xl">
        <div className="w-14 h-14 rounded-full bg-red-50 border-2 border-red-600 flex items-center justify-center font-extrabold text-red-700 mx-auto mb-4 shadow-sm">
          <UserIcon className="w-7 h-7 text-red-600" />
        </div>

        <div className="text-center mb-5 space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-black uppercase tracking-wider">
            Rol Asignado: Cliente / Ciudadano
          </span>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Crear Cuenta Nueva</h1>
          <p className="text-xs sm:text-sm text-slate-600 font-medium">
            Regístrate como cliente para agendar y gestionar tus citas presenciales.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 p-3.5 bg-red-50 border border-red-300 rounded-xl text-red-800 text-xs font-bold leading-relaxed"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1">
              DNI (8 dígitos)
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              maxLength={8}
              value={dni}
              onChange={(e) => setDni(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="Ej: 45678912"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2.5 px-4 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100 transition"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Nombres
              </label>
              <input
                type="text"
                required
                value={nombres}
                onChange={(e) => setNombres(e.target.value)}
                placeholder="Juan Carlos"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2.5 px-4 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100 transition"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Apellidos
              </label>
              <input
                type="text"
                required
                value={apellidos}
                onChange={(e) => setApellidos(e.target.value)}
                placeholder="Pérez Quispe"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2.5 px-4 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1">
              Correo electrónico
            </label>
            <input
              type="email"
              required
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="ciudadano@correo.com"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2.5 px-4 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1">
              Teléfono / Celular
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value.replace(/[^\d+\-\s]/g, '').slice(0, 15))}
              placeholder="987654321"
              maxLength={15}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2.5 px-4 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100 transition"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Contraseña
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mín. 6 caracteres"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2.5 px-4 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100 transition"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Confirmar
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite tu clave"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2.5 px-4 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-extrabold rounded-xl shadow-md hover:shadow-red-200 transition text-sm uppercase tracking-wider mt-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'CREANDO CUENTA DE CLIENTE...' : 'CREAR CUENTA Y AGENDAR CITA'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-100 text-center text-sm text-slate-600 font-medium">
          ¿Ya tienes una cuenta?{' '}
          <Link
            href={`/login${buildAuthQueryString()}`}
            className="font-extrabold text-red-700 underline hover:text-red-800 transition"
          >
            Inicia sesión
          </Link>
        </div>
      </div>

      <div className="mt-6 text-center">
        <Link href="/" className="text-xs font-extrabold text-slate-600 hover:text-red-700 transition">
          ← Volver a la página principal
        </Link>
      </div>
    </div>
  );
}

export default function RegistroPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="w-8 h-8 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <RegistroContent />
    </Suspense>
  );
}
