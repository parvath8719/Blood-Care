import {
  ArrowRightCircle,
  Building2,
  Droplet,
  MapPin,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { ContactRequestModal } from '../components/ContactRequestModal';
import { DonorCard } from '../components/DonorCard';
import { donorApi, extractApiError } from '../services/api';
import { BLOOD_GROUPS, type DonorStats, type PublicDonor } from '../types';

const ORDERED_DISPLAY_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;

export function HomePage() {
  const [stats, setStats] = useState<DonorStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const [quickGroup, setQuickGroup] = useState('');
  const [quickState, setQuickState] = useState('');
  const [quickCity, setQuickCity] = useState('');

  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResults, setSearchResults] = useState<PublicDonor[]>([]);
  const [searchAvailableOnly, setSearchAvailableOnly] = useState(true);
  const [lastQuery, setLastQuery] = useState<{
    bloodGroup: string;
    region: string;
    city: string;
    availableOnly: boolean;
  } | null>(null);
  const [selectedDonor, setSelectedDonor] = useState<PublicDonor | null>(null);

  const resultsSectionRef = useRef<HTMLElement>(null);

  const [heroImgError, setHeroImgError] = useState(false);
  const [driveImgError, setDriveImgError] = useState(false);
  const [smileImgError, setSmileImgError] = useState(false);

  useEffect(() => {
    let active = true;
    donorApi
      .getPublicStats()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch(() => {
        // Handled cleanly in UI
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function executeQuickSearch(availableOnlyFlag: boolean) {
    const cleanGroup = quickGroup.trim();
    const cleanRegion = quickState.trim();
    const cleanCity = quickCity.trim();

    setHasSearched(true);
    setSearching(true);
    setSearchError('');
    setSearchAvailableOnly(availableOnlyFlag);
    setLastQuery({
      bloodGroup: cleanGroup,
      region: cleanRegion,
      city: cleanCity,
      availableOnly: availableOnlyFlag,
    });

    requestAnimationFrame(() => {
      resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    try {
      const data = await donorApi.searchDonors({
        bloodGroup: cleanGroup || undefined,
        region: cleanRegion || undefined,
        city: cleanCity || undefined,
        availableOnly: availableOnlyFlag,
        sortBy: 'recent',
      });
      setSearchResults(data.donors);
    } catch (err) {
      setSearchError(extractApiError(err, 'Unable to search donor records right now.'));
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }

  function handleQuickSearch(e: FormEvent) {
    e.preventDefault();
    void executeQuickSearch(true);
  }

  function handleClearSearch() {
    setQuickGroup('');
    setQuickState('');
    setQuickCity('');
    setHasSearched(false);
    setSearching(false);
    setSearchError('');
    setSearchResults([]);
    setLastQuery(null);
  }

  const fullDirectoryParams = new URLSearchParams();
  if (lastQuery?.bloodGroup) fullDirectoryParams.set('bloodGroup', lastQuery.bloodGroup);
  if (lastQuery?.region) fullDirectoryParams.set('region', lastQuery.region);
  if (lastQuery?.city) fullDirectoryParams.set('city', lastQuery.city);
  if (lastQuery?.availableOnly) fullDirectoryParams.set('availableOnly', 'true');
  const fullDirectoryUrl = `/find-donors${
    fullDirectoryParams.toString() ? `?${fullDirectoryParams.toString()}` : ''
  }`;

  const totalDonors = stats?.totalDonors ?? 0;
  const availableDonors = stats?.availableDonors ?? 0;

  return (
    <div className="bg-[#FAF9F6] text-[#252B36]">
      {/* Full-Width Natural Clinical Hero + Inline Search */}
      <section className="relative bg-[#252B36] text-white">
        <div className="absolute inset-0 overflow-hidden">
          {!heroImgError && (
            <img
              src="/src/assets/images/hero_doctor_patient_care_1796009911456.jpg"
              alt="Compassionate doctor attending to a patient resting in a bright hospital care bed"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover object-center opacity-50"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#252B36]/65 via-[#252B36]/60 to-[#252B36]/85" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-28 sm:pt-18 sm:pb-32 text-center">
          <div className="flex justify-center mb-5">
            <BrandLogo variant="dark" size="md" showTagline />
          </div>

          <h1
            className="font-display font-bold text-white tracking-tight leading-[1.12] max-w-2xl mx-auto"
            style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.5rem)', textWrap: 'balance' }}
          >
            Donate Blood, Save Lives
          </h1>

          <p className="mt-3 text-base sm:text-lg text-stone-200 max-w-xl mx-auto">
            Find compatible blood donors near you in minutes.
          </p>

          {/* Centered Inline Search Bar */}
          <form
            onSubmit={handleQuickSearch}
            className="mt-8 max-w-3xl mx-auto bg-white/20 backdrop-blur-sm p-1.5 rounded-xl"
          >
            <div className="bg-white rounded-lg p-1.5 flex flex-col sm:flex-row items-stretch sm:items-center divide-y sm:divide-y-0 sm:divide-x divide-stone-200 shadow-lg">
              <div className="flex items-center gap-2 px-3 py-2 sm:w-44 shrink-0">
                <Droplet className="w-4 h-4 text-[#C91F37] shrink-0" aria-hidden="true" />
                <select
                  aria-label="Select blood group"
                  value={quickGroup}
                  onChange={(e) => setQuickGroup(e.target.value)}
                  className="w-full text-sm text-[#252B36] bg-transparent font-medium focus:outline-none cursor-pointer"
                >
                  <option value="">All Blood Groups</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 px-3 py-2 flex-1 min-w-0">
                <Building2 className="w-4 h-4 text-[#C91F37] shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="State or District"
                  value={quickState}
                  onChange={(e) => setQuickState(e.target.value)}
                  placeholder="State or District"
                  className="w-full text-sm text-[#252B36] placeholder:text-stone-400 bg-transparent focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 px-3 py-2 flex-1 min-w-0">
                <MapPin className="w-4 h-4 text-[#C91F37] shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="City"
                  value={quickCity}
                  onChange={(e) => setQuickCity(e.target.value)}
                  placeholder="Enter City"
                  className="w-full text-sm text-[#252B36] placeholder:text-stone-400 bg-transparent focus:outline-none"
                />
              </div>

              <div className="pt-1.5 sm:pt-0 sm:pl-1.5 shrink-0">
                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-[#C91F37] hover:bg-[#A8182D] text-white text-sm font-semibold transition-colors duration-150 whitespace-nowrap"
                >
                  <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Search
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Overlapping Two-Panel Action Banner */}
      <section className="relative z-20 px-4 sm:px-6 lg:px-8 -mt-14">
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 rounded-lg overflow-hidden shadow-lg">
          <Link
            to="/donor-register"
            className="group bg-[#C91F37] hover:bg-[#A8182D] transition-colors duration-150 p-7 sm:p-8 flex items-center justify-between gap-6 text-white"
          >
            <div className="space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                Register Now
              </h2>
              <p className="text-sm text-[#FCEBED] leading-relaxed max-w-xs italic">
                &ldquo;One quiet hour from your day can return a bright morning to someone
                waiting.&rdquo;
              </p>
            </div>
            <ArrowRightCircle
              className="w-9 h-9 text-white/90 group-hover:translate-x-1 transition-transform shrink-0"
              aria-hidden="true"
            />
          </Link>

          <Link
            to="/login"
            className="group bg-[#252B36] hover:bg-[#1B2029] transition-colors duration-150 p-7 sm:p-8 flex items-center justify-between gap-6 text-white"
          >
            <div className="space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                Already Registered?
              </h2>
              <p className="text-sm text-stone-200 leading-relaxed max-w-xs italic">
                &ldquo;A simple check-in keeps a quiet promise ready for the day a neighbor needs
                you.&rdquo;
              </p>
            </div>
            <ArrowRightCircle
              className="w-9 h-9 text-white/90 group-hover:translate-x-1 transition-transform shrink-0"
              aria-hidden="true"
            />
          </Link>
        </div>
      </section>

      {/* Live Search Results Section */}
      {(searching || hasSearched) && (
        <section
          ref={resultsSectionRef}
          aria-live="polite"
          className="pt-14 pb-6 bg-[#FAF9F6] scroll-mt-20"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#252B36] tracking-tight">
                    {searching ? 'Searching Donors...' : 'Searched Donor Information'}
                  </h2>
                  {!searching && (
                    <span className="text-sm font-semibold text-[#C91F37] tabular-nums">
                      ({searchResults.length}{' '}
                      {searchResults.length === 1 ? 'donor found' : 'donors found'})
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-stone-600">
                  <span>
                    Blood Group:{' '}
                    <strong className="text-[#252B36]">
                      {lastQuery?.bloodGroup || 'All Groups'}
                    </strong>
                  </span>
                  <span aria-hidden="true">&middot;</span>
                  <span>
                    State / District:{' '}
                    <strong className="text-[#252B36]">{lastQuery?.region || 'Any'}</strong>
                  </span>
                  <span aria-hidden="true">&middot;</span>
                  <span>
                    City: <strong className="text-[#252B36]">{lastQuery?.city || 'Any'}</strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  to={fullDirectoryUrl}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-lg border border-stone-300 bg-white text-sm font-semibold text-[#252B36] hover:bg-stone-50 transition-colors whitespace-nowrap"
                >
                  Open Full Directory
                </Link>
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors whitespace-nowrap"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  Clear Search
                </button>
              </div>
            </div>

            {searchError && (
              <div className="p-4 rounded-xl bg-[#FCEBED] border border-[#F5C2C7] text-sm text-[#C91F37]">
                {searchError}
              </div>
            )}

            {searching ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-64 rounded-xl bg-white border border-stone-200 p-6 animate-pulse flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="h-5 bg-stone-200 rounded w-1/2" />
                      <div className="h-4 bg-stone-100 rounded w-2/3" />
                    </div>
                    <div className="h-10 bg-stone-100 rounded-lg" />
                  </div>
                ))}
              </div>
            ) : searchResults.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-[#FCEBED] mx-auto flex items-center justify-center text-[#C91F37]">
                  <Users className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-[#252B36]">
                    No donors matched this search
                  </h3>
                  <p className="text-sm text-stone-600 max-w-md mx-auto">
                    Try widening the city or including donors who are currently resting.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {searchAvailableOnly && (
                    <button
                      type="button"
                      onClick={() => void executeQuickSearch(false)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] transition-colors whitespace-nowrap"
                    >
                      Include Unavailable Donors
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-stone-300 text-sm font-medium text-[#252B36] hover:bg-stone-50 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    Reset Search
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {searchResults.map((donor) => (
                  <DonorCard
                    key={donor.id}
                    donor={donor}
                    onRequestContact={(target) => setSelectedDonor(target)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Available Blood Donors Grid */}
      <section className="py-16 lg:py-20 bg-[#FAF9F6]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-2 mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252B36] tracking-tight">
              Available Blood Donors
            </h2>
            <p className="text-sm text-stone-600 tabular-nums">
              {loadingStats
                ? 'Loading live donor counts...'
                : `${availableDonors} donors ready now across ${totalDonors} total registered volunteers`}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
            {ORDERED_DISPLAY_GROUPS.map((group) => {
              const entry = stats?.byBloodGroup.find((b) => b.bloodGroup === group);
              const availableCount = entry?.available ?? 0;

              return (
                <Link
                  key={group}
                  to={`/find-donors?bloodGroup=${encodeURIComponent(group)}&availableOnly=true`}
                  className="group relative overflow-hidden rounded-lg bg-[#252B36] hover:bg-[#1B2029] transition-colors duration-150 py-7 px-4 flex flex-col items-center justify-center text-center shadow-sm"
                >
                  <div className="relative z-10 flex items-center gap-1.5">
                    <Droplet
                      className="w-5 h-5 text-[#C91F37] fill-[#C91F37] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-mono text-2xl font-bold text-[#FCEBED] group-hover:text-white transition-colors">
                      {group}
                    </span>
                  </div>

                  <p className="relative z-10 mt-1.5 font-mono text-sm text-stone-300 tabular-nums">
                    ({loadingStats ? '—' : availableCount})
                  </p>

                  <Droplet
                    className="w-14 h-14 text-[#C91F37]/25 fill-[#C91F37]/25 absolute -bottom-3 -right-2 pointer-events-none"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/find-donors"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-stone-300 bg-white text-sm font-semibold text-[#252B36] hover:bg-stone-50 transition-colors"
            >
              View All Registered Donors
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#FCEBED] text-sm font-semibold text-[#C91F37] hover:bg-[#F8D7DB] transition-colors"
            >
              Create Requester Account
            </Link>
          </div>
        </div>
      </section>

      {/* How BloodCare Works */}
      <section className="py-16 lg:py-20 bg-[#F3F2EE] border-t border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 bg-stone-100">
                {!driveImgError ? (
                  <img
                    src="/src/assets/images/blood_care_coordination_1796009737550.jpg"
                    alt="Blood Care coordinator with tablet speaking with a volunteer blood donor in a sunlit clinic"
                    referrerPolicy="no-referrer"
                    onError={() => setDriveImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 text-stone-500">
                    Community Blood Donation Drive
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252B36] tracking-tight">
                  How BloodCare Works
                </h2>
                <p className="mt-2 text-stone-600 leading-relaxed">
                  End-to-end coordination from donor search to verified donation completion.
                </p>
              </div>

              <div className="space-y-5 divide-y divide-stone-200">
                <div className="pt-1">
                  <h3 className="font-display text-base font-bold text-[#252B36]">
                    Search &amp; Verify Medical Eligibility
                  </h3>
                  <p className="mt-1 text-sm text-stone-600 leading-relaxed">
                    Filter live database records by blood group, location, availability, and 90-day
                    donation readiness before sending a request.
                  </p>
                </div>

                <div className="pt-5">
                  <h3 className="font-display text-base font-bold text-[#252B36]">
                    Real-Time Acceptance &amp; Privacy Consent
                  </h3>
                  <p className="mt-1 text-sm text-stone-600 leading-relaxed">
                    Donors receive instant notifications to accept or reject incoming requests,
                    revealing contact details only with explicit consent.
                  </p>
                </div>

                <div className="pt-5">
                  <h3 className="font-display text-base font-bold text-[#252B36]">
                    Complete Outcome &amp; History Tracking
                  </h3>
                  <p className="mt-1 text-sm text-stone-600 leading-relaxed">
                    Every donation is tracked through pending, accepted, completed, or failed states
                    with full audit logs and dashboard analytics.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Donate Blood */}
      <section className="py-16 lg:py-20 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1 space-y-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252B36] tracking-tight">
                Why Donate Blood?
              </h2>
              <p className="text-stone-600 leading-relaxed">
                Every two seconds, someone needs blood for emergency surgery, trauma recovery, or
                chronic hematology care. One whole-blood donation helps up to three patients and
                takes less than an hour from arrival to refreshment.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-lg bg-[#FCEBED]/50 border border-[#F5C2C7]">
                  <p className="font-mono text-2xl font-bold text-[#C91F37] tabular-nums">
                    3 Lives
                  </p>
                  <p className="mt-1 text-xs text-stone-700">
                    Supported per whole-blood donation through component separation
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#FAF9F6] border border-stone-200">
                  <p className="font-mono text-2xl font-bold text-[#252B36] tabular-nums">
                    18–65 yrs
                  </p>
                  <p className="mt-1 text-xs text-stone-600">
                    Eligible age window with 90-day medical recovery spacing
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 bg-stone-100">
                {!smileImgError ? (
                  <img
                    src="/src/assets/images/blood_donation_care_1796009737908.jpg"
                    alt="Smiling volunteer blood donor resting comfortably while a nurse checks vitals after donation"
                    referrerPolicy="no-referrer"
                    onError={() => setSmileImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 text-stone-500">
                    Donor Recovery Lounge
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {selectedDonor && (
        <ContactRequestModal
          donor={selectedDonor}
          onClose={() => setSelectedDonor(null)}
        />
      )}
    </div>
  );
}
