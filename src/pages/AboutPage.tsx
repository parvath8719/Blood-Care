import { HeartPulse, Lock, MapPin, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

export function AboutPage() {
  const [labImgError, setLabImgError] = useState(false);

  return (
    <div className="bg-[#FAF9F6]">
      {/* Header & Mission Split */}
      <section className="border-b border-stone-200 py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
              <p className="text-sm font-semibold text-[#B91C1C]">
                About Blood Care
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1F2626] tracking-tight">
                Connecting Voluntary Donors with Critical Care Needs
              </h1>
              <p className="text-stone-600 leading-relaxed">
                Blood Care is a full-stack Blood Donor Management System designed to remove
                guesswork and frantic phone trees during medical emergencies. By combining structured
                location indexing with privacy-first contact authorization, hospitals and families
                can locate eligible donors rapidly without exposing personal donor data publicly.
              </p>

              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-stone-200">
                <div>
                  <h2 className="font-display text-base font-bold text-[#1F2626]">Our Mission</h2>
                  <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">
                    Ensure every emergency blood request reaches compatible, available local donors
                    within minutes while upholding strict medical data privacy.
                  </p>
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#1F2626]">Our Vision</h2>
                  <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">
                    Build resilient city-by-city voluntary donor networks where regular donation and
                    verified availability eliminate preventable blood shortages.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-72 sm:h-96 lg:h-full min-h-[320px] rounded-2xl overflow-hidden border border-stone-200 bg-stone-100">
                {!labImgError ? (
                  <img
                    src="/src/assets/images/about_medical_lab_1795964548790.jpg"
                    alt="Modern blood bank hematology screening laboratory with technicians and centrifuges"
                    referrerPolicy="no-referrer"
                    onError={() => setLabImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-stone-100">
                    <HeartPulse className="w-12 h-12 text-[#B91C1C] mb-3" aria-hidden="true" />
                    <p className="font-display font-bold text-[#1F2626]">
                      Clinical Hematology &amp; Blood Coordination
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How the Platform Helps & Donor Benefits */}
      <section className="py-16 bg-[#F3F2EE] border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F2626] tracking-tight">
              How the Platform Protects Both Patients and Donors
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
              <MapPin className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#1F2626]">
                Granular Location Search
              </h3>
              <p className="text-sm text-stone-600 leading-relaxed">
                Filter donors by blood group, state, district, and city so patients connect with
                nearby volunteers who can arrive quickly.
              </p>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
              <Lock className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#1F2626]">
                Protected Contact Process
              </h3>
              <p className="text-sm text-stone-600 leading-relaxed">
                Full addresses are never shown publicly, and phone numbers are only unlocked after
                logging an accountable requester inquiry.
              </p>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
              <HeartPulse className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#1F2626]">
                Benefits of Donating
              </h3>
              <p className="text-sm text-stone-600 leading-relaxed">
                Donating blood stimulates healthy red cell renewal, includes routine pre-donation
                vital screening, and directly saves lives in your community.
              </p>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
              <Users className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#1F2626]">
                Self-Service Availability
              </h3>
              <p className="text-sm text-stone-600 leading-relaxed">
                Donors manage their own contact details, donation dates, and rest intervals so
                search results reflect real readiness.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              to="/donor-register"
              className="px-5 py-2.5 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] transition-colors"
            >
              Register as a Donor
            </Link>
            <Link
              to="/find-donors"
              className="px-5 py-2.5 rounded-lg border border-stone-300 bg-white text-[#252B36] text-sm font-semibold hover:bg-stone-50 transition-colors"
            >
              Search Donor Registry
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
