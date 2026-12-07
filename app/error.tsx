"use client";
export default function Error({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <main className="dashboard">
      <section className="panel workspace-alert" role="alert">
        <h1 className="text-2xl font-bold">
          Campaign data unavailable
        </h1>
        <button className="action mt-3" onClick={retry}>
          Try again
        </button>
      </section>
    </main>
  );
}
