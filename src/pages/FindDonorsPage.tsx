import { RotateCcw, Search, ShieldCheck, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ContactRequestModal } from '../components/ContactRequestModal';
import { DonorCard } from '../components/DonorCard';
import { donorApi, extractApiError } from '../services/api';
import { BLOOD_GROUPS, type PublicDonor } from '../types';

interface SearchCriteria {
  bloodGroup: string;
  region: string;
  location: string;
  state: string;
  district: string;
  city: string;
  name: string;
  availableOnly: boolean;
  eligibleOnly: boolean;
  sortBy: 'location' | 'recent';
}

export function FindDonorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [bloodGroup, setBloodGroup] = useState(searchParams.get('bloodGroup') || '');
  const [regionFilter, setRegionFilter] = useState(searchParams.get('region') || '');
  const [locationFilter, setLocationFilter] = useState(searchParams.get('location') || '');
  const [stateFilter, setStateFilter] = useState(searchParams.get('state') || '');
  const [districtFilter, setDistrictFilter] = useState(searchParams.get('district') || '');
  const [cityFilter, setCityFilter] = useState(searchParams.get('city') || '');
  const [nameFilter, setNameFilter] = useState(searchParams.get('name') || '');
  const [availableOnly, setAvailableOnly] = useState(searchParams.get('availableOnly') === 'true');
  const [eligibleOnly, setEligibleOnly] = useState(searchParams.get('eligibleOnly') === 'true');
  const [sortBy, setSortBy] = useState<'location' | 'recent'>(
    searchParams.get('sortBy') === 'location' ? 'location' : 'recent'
  );

  const [activeCriteria, setActiveCriteria] = useState<SearchCriteria>({
    bloodGroup: searchParams.get('bloodGroup') || '',
    region: searchParams.get('region') || '',
    location: searchParams.get('location') || '',
    state: searchParams.get('state') || '',
    district: searchParams.get('district') || '',
    city: searchParams.get('city') || '',
    name: searchParams.get('name') || '',
    availableOnly: searchParams.get('availableOnly') === 'true',
    eligibleOnly: searchParams.get('eligibleOnly') === 'true',
    sortBy: searchParams.get('sortBy') === 'location' ? 'location' : 'recent',
  });

  const [donors, setDonors] = useState<PublicDonor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDonor, setSelectedDonor] = useState<PublicDonor | null>(null);

  const executeSearch = useCallback(async (criteria: SearchCriteria) => {
    setLoading(true);
    setError('');
    setActiveCriteria(criteria);
    try {
      const data = await donorApi.searchDonors({
        bloodGroup: criteria.bloodGroup || undefined,
        region: criteria.region || undefined,
        location: criteria.location.trim() || undefined,
        state: criteria.state.trim() || undefined,
        district: criteria.district.trim() || undefined,
        city: criteria.city.trim() || undefined,
        name: criteria.name.trim() || undefined,
        availableOnly: criteria.availableOnly,
        eligibleOnly: criteria.eligibleOnly,
        sortBy: criteria.sortBy,
      });
      setDonors(data.donors);
    } catch (err) {
      setError(extractApiError(err, 'Failed to fetch donor records.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial: SearchCriteria = {
      bloodGroup: searchParams.get('bloodGroup') || '',
      region: searchParams.get('region') || '',
      location: searchParams.get('location') || '',
      state: searchParams.get('state') || '',
      district: searchParams.get('district') || '',
      city: searchParams.get('city') || '',
      name: searchParams.get('name') || '',
      availableOnly: searchParams.get('availableOnly') === 'true',
      eligibleOnly: searchParams.get('eligibleOnly') === 'true',
      sortBy: searchParams.get('sortBy') === 'location' ? 'location' : 'recent',
    };
    setBloodGroup(initial.bloodGroup);
    setRegionFilter(initial.region);
    setLocationFilter(initial.location);
    setStateFilter(initial.state);
    setDistrictFilter(initial.district);
    setCityFilter(initial.city);
    setNameFilter(initial.name);
    setAvailableOnly(initial.availableOnly);
    setEligibleOnly(initial.eligibleOnly);
    setSortBy(initial.sortBy);
    void executeSearch(initial);
  }, [searchParams, executeSearch]);

  function syncUrlAndSearch(criteria: SearchCriteria) {
    const nextParams = new URLSearchParams();
    if (criteria.bloodGroup) nextParams.set('bloodGroup', criteria.bloodGroup);
    if (criteria.region.trim()) nextParams.set('region', criteria.region.trim());
    if (criteria.location.trim()) nextParams.set('location', criteria.location.trim());
    if (criteria.state.trim()) nextParams.set('state', criteria.state.trim());
    if (criteria.district.trim()) nextParams.set('district', criteria.district.trim());
    if (criteria.city.trim()) nextParams.set('city', criteria.city.trim());
    if (criteria.name.trim()) nextParams.set('name', criteria.name.trim());
    if (criteria.availableOnly) nextParams.set('availableOnly', 'true');
    if (criteria.eligibleOnly) nextParams.set('eligibleOnly', 'true');
    if (criteria.sortBy === 'location') nextParams.set('sortBy', 'location');
    setSearchParams(nextParams);
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    syncUrlAndSearch({
      bloodGroup,
      region: stateFilter || districtFilter ? '' : regionFilter,
      location: locationFilter,
      state: stateFilter,
      district: districtFilter,
      city: cityFilter,
      name: nameFilter,
      availableOnly,
      eligibleOnly,
      sortBy,
    });
  }

  function handleResetFilters() {
    setBloodGroup('');
    setRegionFilter('');
    setLocationFilter('');
    setStateFilter('');
    setDistrictFilter('');
    setCityFilter('');
    setNameFilter('');
    setAvailableOnly(false);
    setEligibleOnly(false);
    setSortBy('recent');
    setSearchParams({});
  }

  function handleIncludeUnavailable() {
    setAvailableOnly(false);
    setEligibleOnly(false);
    syncUrlAndSearch({
      ...activeCriteria,
      availableOnly: false,
      eligibleOnly: false,
    });
  }

  const hasActiveFilters = Boolean(
    activeCriteria.bloodGroup ||
      activeCriteria.region ||
      activeCriteria.location ||
      activeCriteria.state ||
      activeCriteria.district ||
      activeCriteria.city ||
      activeCriteria.name ||
      activeCriteria.availableOnly ||
      activeCriteria.eligibleOnly
  );

  const availableMatchCount = donors.filter((d) => d.isAvailable).length;

  return (
    <div className="bg-[#FAF9F6] min-h-[calc(100vh-4rem)] py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#252B36] tracking-tight">
              Find Blood Donors
            </h1>
            <p className="mt-1.5 text-stone-600 max-w-2xl">
              Search verified donor profiles by blood group, city/location, availability, and
              90-day medical donation eligibility.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-stone-700 bg-white border border-stone-200 rounded-lg px-3.5 py-2">
            <ShieldCheck className="w-4 h-4 text-[#C91F37] shrink-0" aria-hidden="true" />
            <span>Contact details respect donor consent &amp; request acceptance</span>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <form
          onSubmit={handleSearchSubmit}
          className="bg-white border border-stone-200 rounded-xl p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                Blood Group
              </label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
              >
                <option value="">All Blood Groups</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                City / Location
              </label>
              <input
                type="text"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                placeholder="City, district, or state"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">State</label>
              <input
                type="text"
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  if (regionFilter) setRegionFilter('');
                }}
                placeholder="e.g. Maharashtra"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">City</label>
              <input
                type="text"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                placeholder="e.g. Pune"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                Donor Name
              </label>
              <input
                type="text"
                value={nameFilter}
                onChange={(e) => setNameFilter(e.target.value)}
                placeholder="Search by name"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-[#252B36]">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAvailableOnly(checked);
                    syncUrlAndSearch({
                      bloodGroup,
                      region: stateFilter || districtFilter ? '' : regionFilter,
                      location: locationFilter,
                      state: stateFilter,
                      district: districtFilter,
                      city: cityFilter,
                      name: nameFilter,
                      availableOnly: checked,
                      eligibleOnly,
                      sortBy,
                    });
                  }}
                  className="w-4 h-4 rounded border-stone-300 text-[#C91F37] focus:ring-[#C91F37]"
                />
                <span>Available donors only</span>
              </label>

              <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-[#252B36]">
                <input
                  type="checkbox"
                  checked={eligibleOnly}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setEligibleOnly(checked);
                    syncUrlAndSearch({
                      bloodGroup,
                      region: stateFilter || districtFilter ? '' : regionFilter,
                      location: locationFilter,
                      state: stateFilter,
                      district: districtFilter,
                      city: cityFilter,
                      name: nameFilter,
                      availableOnly,
                      eligibleOnly: checked,
                      sortBy,
                    });
                  }}
                  className="w-4 h-4 rounded border-stone-300 text-[#C91F37] focus:ring-[#C91F37]"
                />
                <span>Medically eligible now (90-day clearance)</span>
              </label>

              <div className="flex items-center gap-2 text-sm">
                <span className="text-stone-500">Sort by:</span>
                <select
                  value={sortBy}
                  onChange={(e) => {
                    const nextSort = e.target.value as 'location' | 'recent';
                    setSortBy(nextSort);
                    syncUrlAndSearch({
                      bloodGroup,
                      region: stateFilter || districtFilter ? '' : regionFilter,
                      location: locationFilter,
                      state: stateFilter,
                      district: districtFilter,
                      city: cityFilter,
                      name: nameFilter,
                      availableOnly,
                      eligibleOnly,
                      sortBy: nextSort,
                    });
                  }}
                  className="px-3 py-1.5 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
                >
                  <option value="recent">Recently Updated</option>
                  <option value="location">Location (State / City A–Z)</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-stone-300 text-sm font-medium text-[#252B36] hover:bg-stone-50 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Reset
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] transition-colors whitespace-nowrap"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                Search Donors
              </button>
            </div>
          </div>
        </form>

        {/* Dedicated Searched Information Banner */}
        <section
          aria-live="polite"
          className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-lg font-bold text-[#252B36]">
                {loading ? 'Searching Donor Directory...' : 'Searched Donor Information'}
              </h2>
              {!loading && (
                <span className="text-sm font-semibold text-[#C91F37] tabular-nums">
                  {donors.length} {donors.length === 1 ? 'donor found' : 'donors found'}
                  {donors.length > 0 && ` (${availableMatchCount} available)`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-stone-600">
              <span>
                Blood Group:{' '}
                <strong className="text-[#252B36]">
                  {activeCriteria.bloodGroup || 'All Groups'}
                </strong>
              </span>
              {activeCriteria.location && (
                <>
                  <span aria-hidden="true">&middot;</span>
                  <span>
                    Location: <strong className="text-[#252B36]">{activeCriteria.location}</strong>
                  </span>
                </>
              )}
              {activeCriteria.state && (
                <>
                  <span aria-hidden="true">&middot;</span>
                  <span>
                    State: <strong className="text-[#252B36]">{activeCriteria.state}</strong>
                  </span>
                </>
              )}
              {activeCriteria.city && (
                <>
                  <span aria-hidden="true">&middot;</span>
                  <span>
                    City: <strong className="text-[#252B36]">{activeCriteria.city}</strong>
                  </span>
                </>
              )}
              <span aria-hidden="true">&middot;</span>
              <span>
                Filters:{' '}
                <strong className="text-[#252B36]">
                  {activeCriteria.availableOnly ? 'Available Only' : 'All Availability'}
                  {activeCriteria.eligibleOnly ? ' · Eligible Only' : ''}
                </strong>
              </span>
            </div>
          </div>

          {hasActiveFilters && !loading && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {donors.length === 0 && (activeCriteria.availableOnly || activeCriteria.eligibleOnly) && (
                <button
                  type="button"
                  onClick={handleIncludeUnavailable}
                  className="px-3.5 py-2 rounded-lg bg-[#C91F37] text-white text-xs font-semibold hover:bg-[#A8182D] transition-colors whitespace-nowrap"
                >
                  Show Unavailable / Resting Donors
                </button>
              )}
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3.5 py-2 rounded-lg border border-stone-300 text-xs font-semibold text-[#252B36] hover:bg-stone-50 transition-colors whitespace-nowrap"
              >
                Clear Search
              </button>
            </div>
          )}
        </section>

        {error && (
          <div className="p-4 rounded-xl bg-[#FCEBED] border border-[#F5C2C7] text-sm text-[#C91F37]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="h-72 rounded-xl bg-white border border-stone-200 p-6 animate-pulse flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="h-5 bg-stone-200 rounded w-1/2" />
                  <div className="h-4 bg-stone-100 rounded w-2/3" />
                </div>
                <div className="h-10 bg-stone-100 rounded-lg" />
              </div>
            ))}
          </div>
        ) : donors.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#FCEBED] mx-auto flex items-center justify-center text-[#C91F37]">
              <Users className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#252B36]">No donors found</h2>
              <p className="text-sm text-stone-600 max-w-md mx-auto">
                No registered donors matched your selected blood group, location, or eligibility
                filters.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#252B36] text-white text-sm font-semibold hover:bg-[#1B2029] transition-colors"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {donors.map((donor) => (
              <DonorCard
                key={donor.id}
                donor={donor}
                onRequestContact={(target) => setSelectedDonor(target)}
              />
            ))}
          </div>
        )}
      </div>

      {selectedDonor && (
        <ContactRequestModal
          donor={selectedDonor}
          onClose={() => setSelectedDonor(null)}
        />
      )}
    </div>
  );
}
