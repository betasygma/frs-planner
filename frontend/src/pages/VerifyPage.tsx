import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiRequestError, apiRequest } from "../api/client";
import { Card, ErrorBox, Spinner } from "../components/ui";

type VerificationState =
  | { status: "loading" }
  | { status: "success"; message: string }
  | { status: "error"; message: string };

export function VerifyPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const requestRef = useRef<{
    token: string;
    promise: Promise<{ message: string }>;
  } | null>(null);
  const [state, setState] = useState<VerificationState>(
    token
      ? { status: "loading" }
      : { status: "error", message: "Tautan verifikasi tidak memiliki token." },
  );

  useEffect(() => {
    let active = true;
    if (!token) {
      setState({ status: "error", message: "Tautan verifikasi tidak memiliki token." });
      return () => {
        active = false;
      };
    }

    if (!requestRef.current || requestRef.current.token !== token) {
      // Verification tokens are single-use; reuse the request during effect replay.
      requestRef.current = {
        token,
        promise: apiRequest<{ message: string }>("/auth/verify", {
          method: "POST",
          body: JSON.stringify({ token }),
        }),
      };
    }

    requestRef.current.promise
      .then(() => {
        if (active) {
          setState({ status: "success", message: "Email berhasil diverifikasi. Silakan masuk." });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          const message = error instanceof ApiRequestError && error.statusCode === 401
            ? "Tautan verifikasi tidak valid atau sudah kedaluwarsa."
            : error instanceof Error
              ? error.message
              : "Verifikasi gagal.";
          setState({ status: "error", message });
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <main className="mx-auto flex min-h-[calc(100vh-64px)] w-full max-w-[1100px] justify-center px-4 py-10">
      <Card className="h-fit w-full max-w-md">
        <h1 className="mb-4 text-2xl font-bold text-slate-900">Verifikasi email</h1>
        {state.status === "loading" && <Spinner label="Memverifikasi email..." />}
        {state.status === "error" && <ErrorBox message={state.message} />}
        {state.status === "success" && (
          <p role="status" className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-800">
            {state.message}
          </p>
        )}
        {state.status !== "loading" && (
          <Link
            to="/login"
            className="mt-6 inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            {state.status === "success" ? "Masuk" : "Kembali ke masuk"}
          </Link>
        )}
      </Card>
    </main>
  );
}
