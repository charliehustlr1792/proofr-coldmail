export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading page"
      className="mx-auto min-h-screen max-w-7xl px-5 py-10 sm:px-8 lg:px-12"
    >
      <div className="h-10 w-48 animate-pulse border-[3px] border-black bg-[#FFD93D]" />
      <div className="mt-8 h-20 max-w-xl animate-pulse border-[3px] border-black bg-white" />
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            aria-hidden="true"
            className="h-48 animate-pulse border-[3px] border-black bg-white shadow-[5px_5px_0_#171717]"
            key={item}
          />
        ))}
      </div>
    </main>
  );
}
