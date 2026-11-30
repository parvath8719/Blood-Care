import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  return (
    <footer className="bg-[#252B36] text-stone-300 border-t border-stone-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <Link to="/" className="shrink-0">
          <BrandLogo variant="dark" size="sm" showTagline />
        </Link>

        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
          <Link to="/find-donors" className="hover:text-white transition-colors whitespace-nowrap">
            Find Blood Donors
          </Link>
          <Link to="/donor-register" className="hover:text-white transition-colors whitespace-nowrap">
            Become a Donor
          </Link>
          <Link to="/register" className="hover:text-white transition-colors whitespace-nowrap">
            Register
          </Link>
          <Link to="/about" className="hover:text-white transition-colors whitespace-nowrap">
            About BloodCare
          </Link>
          <Link to="/contact" className="hover:text-white transition-colors whitespace-nowrap">
            Contact
          </Link>
          <Link to="/login" className="hover:text-white transition-colors whitespace-nowrap">
            Login
          </Link>
        </nav>

        <p className="text-xs text-stone-400 whitespace-nowrap">
          &copy; {new Date().getFullYear()} BloodCare
        </p>
      </div>
    </footer>
  );
}
