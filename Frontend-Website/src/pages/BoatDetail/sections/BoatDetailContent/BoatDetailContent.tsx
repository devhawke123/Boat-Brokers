import { formatPrice, type BoatListing } from '../../../../data/boats'
import { IconCube, IconDownload, IconPlay } from '../../icons'
import BoatPhotoBox from '../BoatPhotoBox/BoatPhotoBox'
import lengthIcon from '../../../../assets/icons/length.svg'
import berthIcon from '../../../../assets/icons/berth.svg'
import engineIcon from '../../../../assets/icons/engine.svg'
import yearIcon from '../../../../assets/icons/year.svg'
import sternIcon from '../../../../assets/icons/stern.svg'
import steelIcon from '../../../../assets/icons/steel.svg'

type BoatDetailContentProps = {
  boat: BoatListing
}

export default function BoatDetailContent({ boat }: BoatDetailContentProps) {
  const specChips = [
    { icon: lengthIcon, label: 'Length', value: boat.length },
    { icon: sternIcon, label: 'Stern', value: boat.detail.sternType },
    { icon: yearIcon, label: 'Year Built', value: boat.yearBuilt },
    { icon: steelIcon, label: 'Builder', value: boat.builder },
    { icon: berthIcon, label: 'Berths', value: `${boat.berths}` },
    { icon: engineIcon, label: 'Engine', value: boat.detail.engineMake },
    {
      icon: yearIcon,
      label: 'Blacking',
      value: boat.detail.keySpecs.find((s) => s.label === 'Blacking')?.value,
    },
    {
      icon: steelIcon,
      label: 'Boat safety',
      value: boat.detail.keySpecs.find((s) => s.label === 'Boat Safety')?.value,
    },
    {
      icon: yearIcon,
      label: 'Survey',
      value:
        boat.detail.keySpecs.find((s) => s.label === 'Recent Survey')?.value ??
        boat.detail.history.find((s) => s.label === 'Survey')?.value,
    },
  ].filter((chip) => chip.value && chip.value !== 'N/A')

  const viewingHref = `/boats/${boat.slug}/book-viewing`

  // Only real, hosted brochure files (served from /uploads) can be downloaded
  // directly — the mailto fallback used when a boat has no PDF on file must
  // open the user's mail client instead.
  const hasDownloadableBrochure = boat.detail.brochureUrl?.startsWith('/uploads/') ?? false

  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-8">
        <div className="flex flex-col gap-3">
          <h2 className="font-accent text-2xl text-navy-dark">At a glance</h2>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:gap-4 sm:overflow-x-auto sm:pb-1 lg:flex-wrap lg:overflow-visible">
            {specChips.map((chip) => (
              <div
                key={chip.label}
                className="flex min-w-0 flex-col items-start gap-3 rounded-2xl border border-[#f3f4f6] bg-white p-3 shadow-[0px_10px_40px_-10px_rgba(11,58,88,0.08)] sm:w-[11rem] sm:shrink-0 sm:flex-row sm:items-center sm:gap-4 sm:p-4"
              >
                <img src={chip.icon} alt="" aria-hidden="true" className="size-8 shrink-0 sm:size-10" />
                <span className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
                  <span className="text-xs whitespace-nowrap text-[#6e6e6e]">{chip.label}</span>
                  <span className="font-body text-base font-bold text-navy-dark">{chip.value}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

          <div className="flex flex-col gap-4 rounded-[22px] border border-[#f3f4f6] bg-white p-8 shadow-[0px_10px_40px_-10px_rgba(11,58,88,0.08)]">
            <h2 className="font-accent text-2xl text-navy-dark">Overview</h2>
            <div className="flex flex-col gap-4">
              {boat.detail.overview.map((paragraph, i) => (
                <p key={i} className="text-base leading-[26px] text-[#848484]">
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="flex flex-col gap-4 pt-4">
              <h3 className="font-accent text-lg text-navy-dark">Key Specifications</h3>
              <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
                {boat.detail.keySpecs.map((spec) => (
                  <div key={spec.label} className="flex items-baseline justify-between gap-4 border-b border-[#f3f4f6] py-2">
                    <dt className="shrink-0 text-sm text-[#6e6e6e]">{spec.label}</dt>
                    <dd className="min-w-0 text-right text-sm font-medium text-navy-dark wrap-anywhere">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>

        <div className="flex w-full flex-col gap-6 lg:sticky lg:top-6 lg:w-[22.5rem] lg:shrink-0">
        <BoatPhotoBox boat={boat} />
        <aside className="flex w-full flex-col gap-6 rounded-3xl border border-[#f3f4f6] bg-white p-6 shadow-[0px_20px_50px_-15px_rgba(11,58,88,0.15)]">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-[#6e6e6e]">Asking Price</p>
            <p className="font-body text-4xl font-bold text-navy-dark">{formatPrice(boat.priceValue)}</p>
          </div>

          <div className="flex flex-col gap-3">
            <a
              {...(boat.detail.brochureUrl
                ? {
                    href: boat.detail.brochureUrl,
                    ...(hasDownloadableBrochure
                      ? { download: `${boat.name} - Brochure.pdf` }
                      : { target: '_blank', rel: 'noreferrer' }),
                  }
                : { 'aria-disabled': true, title: 'Brochure not available', 'aria-label': 'Brochure not available' })}
              className={
                boat.detail.brochureUrl
                  ? 'inline-flex items-center justify-center gap-2 rounded-xl border-2 border-transparent bg-blue px-4 py-3.5 text-base font-semibold text-white transition-colors duration-300 hover:border-blue hover:bg-white hover:text-navy-dark'
                  : 'inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border-2 border-transparent bg-blue px-4 py-3.5 text-base font-semibold text-white opacity-40'
              }
            >
              <IconDownload className="size-4" />
              Download PDF Brochure
            </a>

            <div className="flex gap-3">
              <a
                {...(boat.detail.videoUrl
                  ? { href: boat.detail.videoUrl, target: '_blank', rel: 'noreferrer' }
                  : { 'aria-disabled': true, title: 'Video not available', 'aria-label': 'Video not available' })}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#e5e7eb] bg-white px-4 py-3 text-sm font-semibold text-navy-dark ${
                  boat.detail.videoUrl
                    ? 'transition-colors duration-300 hover:border-blue hover:bg-blue hover:text-white'
                    : 'cursor-not-allowed opacity-40'
                }`}
              >
                <IconPlay className="size-3.5 text-blue" />
                Video
              </a>
              <a
                {...(boat.detail.virtualTourUrl
                  ? { href: boat.detail.virtualTourUrl, target: '_blank', rel: 'noreferrer' }
                  : { 'aria-disabled': true, title: 'Virtual tour not available', 'aria-label': 'Virtual tour not available' })}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#e5e7eb] bg-white px-4 py-3 text-sm font-semibold text-navy-dark ${
                  boat.detail.virtualTourUrl
                    ? 'transition-colors duration-300 hover:border-blue hover:bg-blue hover:text-white'
                    : 'cursor-not-allowed opacity-40'
                }`}
              >
                <IconCube className="size-3.5 text-blue" />
                Virtual Tour
              </a>
            </div>

            <a
              href={viewingHref}
              className="inline-flex items-center justify-center rounded-xl bg-[rgba(28,191,255,0.1)] px-4 py-3.5 text-base font-semibold text-navy-dark transition-colors duration-300 hover:bg-blue hover:text-white"
            >
              Book A Viewing
            </a>
          </div>
        </aside>
        </div>
    </div>
  )
}
