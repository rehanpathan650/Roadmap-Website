import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-[80vh] place-items-center px-6 pt-32 text-center">
      <div>
        <p className="font-display text-[30vw] leading-none text-paper/[0.06] md:text-[16rem]">404</p>
        <h1 className="-mt-10 font-display text-5xl">Off the map.</h1>
        <p className="mt-3 text-fog">This road doesn’t exist (yet).</p>
        <Link href="/" className="mt-8 inline-block rounded-full bg-paper px-6 py-3 text-ink">Back home</Link>
      </div>
    </div>
  );
}
