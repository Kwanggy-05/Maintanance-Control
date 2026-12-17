'use client';

import axios, { endpoints } from 'src/lib/axios';

// ----------------------------------------------------------------------

export type SignInParams = {
  employeeCode: string;
  password: string;
};

export type SignUpParams = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

async function readErrorMessage(res: Response, fallback: string) {
  try {
    const data = await res.json();
    return data?.message || fallback;
  } catch {
    return fallback;
  }
}

/** **************************************
 * Sign in (local users table + cookie session)
 *************************************** */
export const signInWithPassword = async ({
  employeeCode,
  password,
}: SignInParams): Promise<void> => {
  const res = await fetch('/api/auth/sign-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ employeeCode, password }),
  });

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'เข้าสู่ระบบไม่สำเร็จ'));
  }
};

/** **************************************
 * Sign up
 *************************************** */
export const signUp = async ({
  email,
  password,
  firstName,
  lastName,
}: SignUpParams): Promise<void> => {
  const params = { email, password, firstName, lastName };

  try {
    const res = await axios.post(endpoints.auth.signUp, params);
    const { accessToken } = res.data;
    if (!accessToken) {
      throw new Error('Access token not found in response');
    }
  } catch (error) {
    console.error('Error during sign up:', error);
    throw error;
  }
};

/** **************************************
 * Sign out (revoke DB session + clear cookie)
 *************************************** */
export const signOut = async (): Promise<void> => {
  const res = await fetch('/api/auth/sign-out', {
    method: 'POST',
    credentials: 'same-origin',
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'ออกจากระบบไม่สำเร็จ'));
  }
};
