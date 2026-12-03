import type { BoatListing } from '../../../../data/boats'
import { boatStatusStyles } from '../../../../data/boats'

type BoatListingCardProps = {
  boat: BoatListing
}

export default function BoatListingCard({ boat }: BoatListingCardProps) {
  const status = boat.status ? boatStatusStyles[boat.status] : null
  const detailHref = `/boats/${boat.slug}`
  const isUnderOffer = boat.status === 'under-offer'

  return (
    <article className="relative flex w-full flex-col overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.1),0px_2px_4px_-1px_rgba(0,0,0,0.06)]">
      <a href={detailHref} className="relative h-[300px] w-full shrink-0 overflow-hidden" aria-label={`View details for ${boat.name}`}>
        <img src={boat.image} alt={boat.name} className="size-full object-cover transition-transform duration-300 hover:scale-[1.02]" />
        {status && (
          <span
            className={`absolute top-3 left-3 rounded-md px-2.5 py-1 font-bold tracking-[0.6px] text-white uppercase shadow-sm ${
              boat.status === 'sold' ? 'bg-red-600 text-sm' : `text-xs ${status.className}`
            }`}
          >
            {status.label}
          </span>
        )}
      </a>

      <div className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-2">
          <h3 className="font-body text-2xl leading-[1.3] font-bold tracking-[-0.5px] text-[#1e293b] capitalize">
            {boat.name}
          </h3>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-[#e2e8f0] pb-4 text-sm text-[#4b5563]">
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-medium text-[#1e293b]">Length:</dt>
            <dd className="min-w-0 truncate">{boat.length}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-medium text-[#1e293b]">Stern:</dt>
            <dd className="min-w-0 truncate">{boat.sternType || '—'}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-medium text-[#1e293b]">Year Built:</dt>
            <dd className="min-w-0 truncate">{boat.yearBuilt}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-medium text-[#1e293b]">Builder:</dt>
            <dd className="min-w-0 truncate">{boat.builder}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-medium text-[#1e293b]">Berths:</dt>
            <dd className="min-w-0 truncate">{boat.berths}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-medium text-[#1e293b]">Location:</dt>
            <dd className="min-w-0 truncate">{boat.location.replace(/^location\s+/i, '')}</dd>
          </div>
        </dl>

        <div className="flex items-center justify-between">
          <p
            className={`font-body font-bold ${
              boat.status === 'sold'
                ? 'text-3xl text-red-600'
                : isUnderOffer
                  ? 'text-2xl text-[#f59e0b]'
                  : 'text-2xl text-navy-dark'
            }`}
          >
            {boat.price}
          </p>
          <a
            href={detailHref}
            className="relative z-10 text-xl font-semibold text-blue hover:underline"
            aria-label={`View details for ${boat.name}`}
          >
            View Details
          </a>
        </div>
      </div>
    </article>
  )
}
