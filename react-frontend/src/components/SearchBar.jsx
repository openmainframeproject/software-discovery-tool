/* global BigInt */
import FilterSidebar from './FilterSidebar/FilterSidebar';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import omfLogo from "../images/openmainframe-logo.png";
import SearchResults from './SearchResults.jsx';
import HeroSection from './HeroSection';
import '../App.css';

const DEFAULT_API_BASE_URL = 'http://localhost:5000';

const normalizeApiBaseUrl = (rawUrl) => {
  const trimmedUrl = (rawUrl || '').trim();
  if (!trimmedUrl || trimmedUrl === 'undefined' || trimmedUrl === 'null') {
    return DEFAULT_API_BASE_URL;
  }
  return trimmedUrl.replace(/\/+$/, '');
};

function SearchBar({ onSearchPerformed }) {
  const [input, setInput] = useState("");
  const [searchDescription, setSearchDescription] = useState(false);
  const [showRepo, setShowRepo] = useState(false);
  const [results, setResults] = useState([]);
  const [searchPerformed, setSearchPerformed] = useState(false);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [osList, setOsList] = useState({});
  const [selectedVersions, setSelectedVersions] = useState({});
  const [expandedOS, setExpandedOS] = useState({});
  const [refinePackageName, setRefinePackageName] = useState('');
  const [loading, setLoading] = useState(false);
  const [totalResultsCount, setTotalResultsCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedParentDistributions, setSelectedParentDistributions] = useState([]);
  const [noDistributionMessage, setNoDistributionMessage] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [lastSearchParams, setLastSearchParams] = useState(null);


  const BASE_URL = useMemo(
    () => normalizeApiBaseUrl(import.meta.env.VITE_REACT_APP_API_URL),
    []
  );
  
  const fetchOSList = useCallback(() => {
    fetch(`${BASE_URL}/getSupportedDistros`)
      .then((response) => response.json())
      .then((data) => {
        setOsList(data);
      })
      .catch((error) => {
        console.error('Error fetching supported distros:', error);
      });
  }, [BASE_URL]);

  useEffect(() => {
    fetchOSList();
  }, [fetchOSList]);

  useEffect(() => {
    if (Object.keys(osList).length > 0) {
      const allSelected = {};
      Object.keys(osList).forEach((os) => {
        allSelected[os] = {};
        Object.keys(osList[os]).forEach((version) => {
          allSelected[os][version] = true;
        });
      });
      setSelectedVersions(allSelected);
      setSelectedParentDistributions(Object.keys(osList));
    }
  }, [osList]);

  useEffect(() => {
    onSearchPerformed(searchPerformed);
  }, [searchPerformed, onSearchPerformed]);

  useEffect(() => {
    if (searchPerformed) {
      const anySelected = Object.values(selectedVersions).some(versions =>
        Object.values(versions).some(Boolean)
      );
      setNoDistributionMessage(!anySelected);
    }
  }, [selectedVersions, searchPerformed]);

   const generateSearchBitFlag = () => {
    let searchBitFlag = 0n;
    Object.entries(selectedVersions).forEach(([os, versions]) => {
      Object.entries(versions).forEach(([version, isSelected]) => {
        if (isSelected) {
          searchBitFlag |= BigInt(osList[os][version]);
        }
      });
    });
    return searchBitFlag.toString();
  };

  const fetchData = (value, exact, page = 0, limit = itemsPerPage, params = null) => {
    const searchBitFlag = params && params.searchBitFlag !== undefined ? params.searchBitFlag : generateSearchBitFlag();
    const isExact = params && params.exact !== undefined ? params.exact : exact;
    const searchTerm = params && params.value !== undefined ? params.value : value;
    
    const encodedSearchTerm = encodeURIComponent(searchTerm);
    const apiUrl = `${BASE_URL}/searchPackages?search_term=${encodedSearchTerm}&exact_match=${isExact}&search_bit_flag=${searchBitFlag}&page_number=${page}&search_description=false&limit=${limit}`;

    setLoading(true);
    setSearchError("");

    fetch(apiUrl)
      .then((response) => response.json())
      .then((data) => {
        if (data.error) {
          throw new Error(data.error);
        }
        const transformedResults = data.packages.map(pkg => ({
          packageName: pkg.packageName,
          description: pkg.description || 'No description available',
          version: pkg.version || 'No version information',
          ostag: pkg.osName || 'No OSTag information',
          repo: pkg.repo || null
        }));
        setResults(transformedResults);
        setTotalResultsCount(data.total_packages || 0);
        setTotalPages(data.last_page || 0);
        setCurrentPage(page);
        setSearchPerformed(true);
        setLoading(false);
        setLastSearchParams({ value: searchTerm, exact: isExact, searchBitFlag });
      })
      .catch((error) => {
        console.error('Error fetching data:', error);
        setSearchError("Failed to fetch results. Please try again.");
        setSearchPerformed(true);
        setLoading(false);
      });
  };

  const handleChange = (value) => {
    setInput(value);
  };

  const validateInput = (value, exact) => {
    const trimmed = value.trim();
    if (!trimmed) return false;
    if (!exact && trimmed.length < 3 && !trimmed.includes('*')) {
      setSearchError("Please enter at least three characters for a pattern search.");
      return false;
    }
    return true;
  };

  const handleSearch = () => {
    if (validateInput(input, false)) {
      fetchData(input, false, 0);
    }
  };

  const handleSearchExact = () => {
    if (validateInput(input, true)) {
      fetchData(input, true, 0);
    }
  };

  const handlePageChange = (newPage) => {
    if (lastSearchParams) {
      fetchData(null, null, newPage, itemsPerPage, lastSearchParams);
    }
  };

  const handleItemsPerPageChange = (e) => {
    const newLimit = Number(e.target.value);
    setItemsPerPage(newLimit);
    if (lastSearchParams) {
      fetchData(null, null, 0, newLimit, lastSearchParams);
    }
  };

  const toggleExpand = (os) => {
    setExpandedOS(prev => ({ ...prev, [os]: !prev[os] }));
  };

  const handleVersionToggle = (os, version) => {
    const osVersions = { ...(selectedVersions[os] || {}) };
    osVersions[version] = !osVersions[version];
    const updated = { ...selectedVersions, [os]: osVersions };

    const selectedParents = Object.keys(updated).filter(o =>
      Object.values(updated[o]).some(Boolean)
    );

    let bitFlag = 0n;
    Object.entries(updated).forEach(([o, versions]) => {
      Object.entries(versions).forEach(([v, isSelected]) => {
        if (isSelected && osList[o] && osList[o][v]) {
          bitFlag |= BigInt(osList[o][v]);
        }
      });
    });

    setSelectedVersions(updated);
    setSelectedParentDistributions(selectedParents);

    if (searchPerformed && lastSearchParams) {
      fetchData(null, null, 0, itemsPerPage, {
        ...lastSearchParams,
        searchBitFlag: bitFlag.toString()
      });
    }
  };

  const handleParentToggle = (os) => {
    const versions = Object.keys(osList[os] || {});
    const isAllSelected = versions.length > 0 && versions.every(v => selectedVersions[os]?.[v]);
    const targetState = !isAllSelected;

    const osVersions = {};
    versions.forEach(v => {
      osVersions[v] = targetState;
    });

    const updated = { ...selectedVersions, [os]: osVersions };

    const selectedParents = Object.keys(updated).filter(o =>
      Object.values(updated[o]).some(Boolean)
    );

    let bitFlag = 0n;
    Object.entries(updated).forEach(([o, vers]) => {
      Object.entries(vers).forEach(([v, isSelected]) => {
        if (isSelected && osList[o] && osList[o][v]) {
          bitFlag |= BigInt(osList[o][v]);
        }
      });
    });

    setSelectedVersions(updated);
    setSelectedParentDistributions(selectedParents);

    if (searchPerformed && lastSearchParams) {
      fetchData(null, null, 0, itemsPerPage, {
        ...lastSearchParams,
        searchBitFlag: bitFlag.toString()
      });
    }
  };

  const handleClearFilters = () => {
    setSelectedVersions({});
    setSelectedParentDistributions([]);
  };

  return (
    <div style={{ width: '100%' }}>
      <div className="search-bar-wrapper">
        <div className="omf-logo">
          <img className="image-11" src={omfLogo} alt="OMF Logo" />
        </div>
        <div className="searchbox">
          <input
            className="searchbox-input"
            name="search"
            placeholder="Search Packages"
            type="text"
            value={input}
            onChange={(e) => handleChange(e.target.value)}
          />
        </div>
        <div className="search-button-container">
          <button
            className="search-button-container-item bg-customBlue"
            onClick={handleSearch}
            alt="Search button"
          >
            <p className="text-inside-button">Search</p>
          </button>
          <button
            className="search-button-container-item bg-customBlue"
            onClick={handleSearchExact}
            alt="Search Exact button"
          >
            <p className="text-inside-button">Search Exact</p>
          </button>
        </div>
      </div>

      {searchPerformed && noDistributionMessage && (
        <div className="text-center text-red-500 mt-2">
          No distribution selected
        </div>
      )}

      <div className="flex justify-center mt-2">
        <label className="flex items-center">
          <input
            type="checkbox"
            checked={searchDescription}
            onChange={() => setSearchDescription(!searchDescription)}
            className="mr-2"
          />
          Search Description
        </label>
        <label className="flex items-center ml-4">
          <input
            type="checkbox"
            checked={showRepo}
            onChange={() => setShowRepo(!showRepo)}
            className="mr-2"
          />
          Show Repository
        </label>
      </div>

      <div className="text-center mt-2 font-bold">
        Enter the name of the package or at least three characters to enable pattern search. Wildcard ('*') can be used either before or after the search keywords.
      </div>

      {searchError && (
        <div className="text-center mt-2 text-red-600 font-semibold">
          {searchError}
        </div>
      )}

      <div className="results-layout">
        <FilterSidebar
          osList={osList}
          expandedOS={expandedOS}
          onToggleExpand={toggleExpand}
          selectedVersions={selectedVersions}
          onVersionToggle={handleVersionToggle}
          onParentToggle={handleParentToggle}
          refinePackageName={refinePackageName}
          onRefineChange={setRefinePackageName}
          onClearFilters={handleClearFilters}
          searchPerformed={searchPerformed}
        />
        <div className="results-main">
          {!searchPerformed && <HeroSection />}
          {searchPerformed && (
            <>
              <div className="results-count text-center sm:text-left">
                {totalResultsCount > 0
                  ? `${totalResultsCount} package${totalResultsCount !== 1 ? 's' : ''} found`
                  : '0 packages found'}
              </div>

              {totalResultsCount > 5 && (
                <div className="records-per-page mt-2 flex justify-center sm:justify-start items-center">
                  <label className="text-sm">
                    Records per page:
                    <select
                      value={itemsPerPage}
                      onChange={handleItemsPerPageChange}
                      className="ml-2 p-1 border rounded text-sm"
                    >
                      {[5, 10, 20, 30, 40, 50]
                        .filter((count) => count <= totalResultsCount || count === 5)
                        .map((count) => (
                          <option key={count} value={count}>
                            {count}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              )}

              {loading ? (
                <div className="text-center mt-4">Loading...</div>
              ) : (
                <SearchResults
                  results={results}
                  showDesc={searchDescription}
                  showRepo={showRepo}
                  itemsPerPage={itemsPerPage}
                  searchPerformed={searchPerformed}
                  totalResultsCount={totalResultsCount}
                  selectedParentDistributions={selectedParentDistributions}
                  osList={osList}
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                  refinePackageName={refinePackageName}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default SearchBar;
