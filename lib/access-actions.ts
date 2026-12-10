"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import {
  ACCESS_COOKIE_NAME,
  ACCESS_SESSION_MAX_AGE_SECONDS,
  createAccessToken,
  isValidAccessPassword,
} from "@/lib/access"

export type LoginState = {
  error: string | null
}

const INCORRECT_PASSWORD_MESSAGE = "Contraseña incorrecta."
const NOT_CONFIGURED_MESSAGE = "El acceso no está configurado. Falta UPLINK_ACCESS_PASSWORD en el proyecto."
const MAX_PASSWORD_LENGTH = 256

export async function loginAction(_previousState: LoginState, formData: FormData): Promise<LoginState> {
  const token = createAccessToken()
  if (!token) {
    return { error: NOT_CONFIGURED_MESSAGE }
  }

  const password = formData.get("password")
  if (typeof password !== "string" || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    return { error: INCORRECT_PASSWORD_MESSAGE }
  }

  if (!isValidAccessPassword(password)) {
    return { error: INCORRECT_PASSWORD_MESSAGE }
  }

  const cookieStore = await cookies()
  cookieStore.set(ACCESS_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: ACCESS_SESSION_MAX_AGE_SECONDS,
  })
  redirect("/")
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(ACCESS_COOKIE_NAME)
  redirect("/")
}
