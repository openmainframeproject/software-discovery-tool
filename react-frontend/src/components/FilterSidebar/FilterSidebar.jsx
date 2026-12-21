import React from 'react';

function FilterSidebar({
    osList,
    expandedOS,
    onToggleExpand,
    selectedVersions,
    onVersionToggle,
    onParentToggle,
    refinePackageName,
    onRefineChange,
    onClearFilters,
    searchPerformed
}) {
    return (
        <div className="filter-sidebar">
            {searchPerformed && (
                <div className="refine-filters">
                    <label>
                        Refine results on this page
                        <input
                            type="text"
                            value={refinePackageName}
                            onChange={(e) => onRefineChange(e.target.value)}
                            placeholder="Search within page..."
                            className="ml-2 p-1 border rounded"
                        />
                    </label>
                </div>
            )}

            <div className="filter-distribution">
                <p className="filter-heading">Filter distribution</p>
                {Object.keys(osList).map((os) => {
                    const versions = Object.keys(osList[os] || {});
                    const selectedCount = versions.filter(v => selectedVersions[os]?.[v]).length;
                    const isFullySelected = versions.length > 0 && selectedCount === versions.length;
                    const isPartiallySelected = selectedCount > 0 && selectedCount < versions.length;

                    return (
                        <div key={os} className="distro-group">
                            <div className="distro-group-header">
                                <span
                                    className="distro-expand-icon"
                                    onClick={() => onToggleExpand(os)}
                                    title={expandedOS[os] ? "Collapse versions" : "Expand versions"}
                                >
                                    {expandedOS[os] ? '▾' : '▸'}
                                </span>
                                <input
                                    type="checkbox"
                                    checked={isFullySelected}
                                    ref={(el) => {
                                        if (el) el.indeterminate = isPartiallySelected;
                                    }}
                                    onChange={() => onParentToggle(os)}
                                    onClick={(e) => e.stopPropagation()}
                                    className="distro-parent-checkbox"
                                    aria-label={`Select all ${os} versions`}
                                />
                                <span
                                    className="distro-name"
                                    onClick={() => onToggleExpand(os)}
                                >
                                    {os}
                                </span>
                            </div>
                            {expandedOS[os] && (
                                <div className="distro-versions">
                                    {versions.map((version) => (
                                        <label key={version} className="version-checkbox-row">
                                            <input
                                                type="checkbox"
                                                checked={!!(selectedVersions[os] && selectedVersions[os][version])}
                                                onChange={() => onVersionToggle(os, version)}
                                            />
                                            {version}
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            <button className="clear-filters-btn" onClick={onClearFilters}>
                Clear filters
            </button>
        </div>
    );
}

export default FilterSidebar;