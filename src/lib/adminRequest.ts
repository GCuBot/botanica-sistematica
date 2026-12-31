import { supabase } from "./supabase";

export async function adminRequest<T>(body: object): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  const headers = new Headers({ "Content-Type": "application/json" });
  if (session) headers.set("Authorization", "Bearer " + session.access_token);
  const response = await fetch("/api/photos", {
    method: "POST", headers, body: JSON.stringify(body), cache: "no-store",
  });
  if (response.status === 401 || response.status === 403) {
    window.location.replace("/");
    throw new Error("Acceso denegado.");
  }
  if (!response.ok) throw new Error("No se pudo completar la solicitud.");
  return response.json();
}
