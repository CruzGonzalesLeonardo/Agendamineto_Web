import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SupabaseUserRepository } from './supabase-user-repository';

const mockFrom = vi.fn();
const mockIsolatedSignUp = vi.fn();

vi.mock('@/infrastructure/supabase/client', () => ({
  createSupabaseBrowserClient: () => ({
    from: mockFrom,
  }),
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      signUp: mockIsolatedSignUp,
    },
  }),
}));

describe('SupabaseUserRepository.registerClientAccount', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'anon-key';
  });

  function setupPerfilMocks(options: {
    existingDni?: any[];
    existingEmail?: any[];
    insertError?: any;
    upsertError?: any;
  }) {
    const insertMock = vi.fn().mockResolvedValue({ error: options.insertError ?? null });
    const upsertMock = vi.fn().mockResolvedValue({ error: options.upsertError ?? null });

    let selectCall = 0;
    mockFrom.mockImplementation((table: string) => {
      if (table !== 'perfil_usuario') throw new Error(`Unexpected table ${table}`);
      return {
        select: () => ({
          eq: () => ({
            limit: async () => {
              selectCall += 1;
              return { data: options.existingDni ?? [], error: null };
            },
          }),
          ilike: () => ({
            limit: async () => {
              selectCall += 1;
              return { data: options.existingEmail ?? [], error: null };
            },
          }),
        }),
        insert: insertMock,
        upsert: upsertMock,
      };
    });

    return { insertMock, upsertMock, getSelectCount: () => selectCall };
  }

  it('valida DNI de 8 dígitos numéricos y contraseña mínima de 6 caracteres', async () => {
    const repo = new SupabaseUserRepository();

    await expect(
      repo.registerClientAccount({
        dni: '1234',
        nombres: 'Ana',
        apellidos: 'López',
        correo: 'ana@correo.com',
        password: 'password123',
      })
    ).rejects.toThrow('8 dígitos');

    await expect(
      repo.registerClientAccount({
        dni: '44556677',
        nombres: 'Ana',
        apellidos: 'López',
        correo: 'ana@correo.com',
        password: '123',
      })
    ).rejects.toThrow('al menos 6 caracteres');
  });

  it('rechaza si el DNI o correo ya están registrados', async () => {
    const repo = new SupabaseUserRepository();
    setupPerfilMocks({ existingDni: [{ id_usuario: 'u-1' }] });

    await expect(
      repo.registerClientAccount({
        dni: '44556677',
        nombres: 'Ana',
        apellidos: 'López',
        correo: 'ana@correo.com',
        password: 'ClaveSegura1',
      })
    ).rejects.toThrow('Ya existe una cuenta registrada con el DNI 44556677');

    setupPerfilMocks({ existingDni: [], existingEmail: [{ id_usuario: 'u-2' }] });
    await expect(
      repo.registerClientAccount({
        dni: '44556678',
        nombres: 'Ana',
        apellidos: 'López',
        correo: 'ana@correo.com',
        password: 'ClaveSegura1',
      })
    ).rejects.toThrow('Ya existe una cuenta registrada con el correo ana@correo.com');
  });

  it('registra siempre al usuario con rol fijo CLIENTE (id_rol = 1, id_agencia = null)', async () => {
    const repo = new SupabaseUserRepository();
    const { insertMock } = setupPerfilMocks({});

    const user = await repo.registerClientAccount({
      dni: '44556677',
      nombres: '  Ana María ',
      apellidos: ' Quispe Torres ',
      correo: 'ANA@CORREO.COM ',
      telefono: '987654321',
      password: 'ClaveSegura1',
    });

    expect(insertMock).toHaveBeenCalledTimes(1);
    const payload = insertMock.mock.calls[0][0];
    expect(payload.id_rol).toBe(1);
    expect(payload.id_agencia).toBeNull();
    expect(payload.correo).toBe('ana@correo.com');
    expect(payload.dni).toBe('44556677');
    expect(user.id_rol).toBe(1);
    expect(user.rol).toBe('CLIENTE');
    expect(user.rol_nombre).toBe('Cliente');
    expect(user.id_agencia).toBeNull();
  });

  it('usa auth.signUp como respaldo si existe FK a auth.users y fuerza id_rol = 1', async () => {
    const repo = new SupabaseUserRepository();
    const { upsertMock } = setupPerfilMocks({
      insertError: { code: '23503', message: 'violates foreign key constraint perfil_usuario_id_usuario_fkey' },
    });
    mockIsolatedSignUp.mockResolvedValue({
      data: { user: { id: 'auth-uuid-123' } },
      error: null,
    });

    const user = await repo.registerClientAccount({
      dni: '44556679',
      nombres: 'Carlos',
      apellidos: 'Meza',
      correo: 'carlos@correo.com',
      password: 'ClaveSegura1',
    });

    expect(mockIsolatedSignUp).toHaveBeenCalledTimes(1);
    expect(upsertMock).toHaveBeenCalledTimes(1);
    const upsertPayload = upsertMock.mock.calls[0][0];
    expect(upsertPayload.id_usuario).toBe('auth-uuid-123');
    expect(upsertPayload.id_rol).toBe(1);
    expect(upsertPayload.id_agencia).toBeNull();
    expect(user.id_usuario).toBe('auth-uuid-123');
    expect(user.rol).toBe('CLIENTE');
  });
});
