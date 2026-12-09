import React, { useEffect, useId, useRef, useState } from "react";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function TermHint({ term, meaning, mode }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 12, top: 12 });
  const wrapper = useRef(null);
  const tooltipId = useId();
  const modeLabels = {
    comprehensive: "Comprehensive notes",
    understanding: "Understanding notes",
    examination: "Examination notes",
  };

  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (!wrapper.current?.contains(event.target)) close();
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const toggle = () => {
    if (open) {
      close();
      return;
    }
    const bounds = wrapper.current?.getBoundingClientRect();
    const width = Math.min(280, window.innerWidth - 24);
    const left = bounds
      ? Math.min(Math.max(12, bounds.left), window.innerWidth - width - 12)
      : 12;
    const top = bounds && bounds.bottom + 150 > window.innerHeight
      ? Math.max(12, bounds.top - 128)
      : (bounds?.bottom || 12) + 8;
    setPosition({ left, top });
    setOpen(true);
  };

  return (
    <span className="term-hint" ref={wrapper}>
      <button
        type="button"
        className="term-hint-trigger"
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={toggle}
      >
        {term}
      </button>
      {open && (
        <span
          className="term-hint-popup"
          id={tooltipId}
          role="tooltip"
          style={{ left: position.left, top: position.top }}
        >
          <strong>{modeLabels[mode] || "Term meaning"}</strong>
          <span>{meaning}</span>
        </span>
      )}
    </span>
  );
}

const renderInline = (text, terms, mode) => {
  const names = [...terms.keys()].sort((left, right) => right.length - left.length);
  const termPattern = names.length
    ? `|\\b(?:${names.map(escapeRegex).join("|")})\\b`
    : "";
  const matcher = new RegExp(`\\*\\*[^*]+\\*\\*${termPattern}`, "gi");
  const parts = [];
  const value = String(text);
  let cursor = 0;
  let match;
  while ((match = matcher.exec(value)) !== null) {
    if (match.index > cursor) parts.push(value.slice(cursor, match.index));
    const item = match[0];
    if (item.startsWith("**")) {
      parts.push(<strong key={`${match.index}-bold`}>{item.slice(2, -2)}</strong>);
    } else {
      const definition = terms.get(item.toLocaleLowerCase());
      parts.push(
        <TermHint
          key={`${match.index}-${item}`}
          term={item}
          meaning={definition}
          mode={mode}
        />,
      );
    }
    cursor = matcher.lastIndex;
  }
  if (cursor < value.length) parts.push(value.slice(cursor));
  return parts;
};

const Marker = ({ marker, sources }) => {
  const labels = {
    critical: "Must understand",
    "high-yield": "Examination focus",
    clinical: "Clinical correlation",
    extra: "Supplementary",
  };
  return (
    <article className={`note-marker note-marker-${marker.type}`}>
      <strong>{labels[marker.type] || marker.type}</strong>
      <span>{marker.concept}</span>
      {marker.reason && <p>{marker.reason}</p>}
      {marker.basis && <small>Basis: {marker.basis}</small>}
      <SourceCitations references={marker.sourceRefs} sources={sources} />
    </article>
  );
};

function SourceCitations({ references, sources }) {
  if (!Array.isArray(references) || !references.length) return null;
  const locations = new Map();
  for (const source of sources) {
    for (const segment of source.segments || []) {
      locations.set(segment.sourceId, {
        name: source.name,
        location: segment.location,
      });
    }
  }
  return (
    <ul className="source-citations" aria-label="Sources">
      {references.map((reference, index) => {
        const source = locations.get(reference.sourceId);
        const location = reference.location || source?.location;
        return (
          <li key={`${reference.sourceId}-${location}-${index}`}>
            <span>{source?.name || reference.name || reference.sourceId}</span>
            {location && <small>{location}</small>}
          </li>
        );
      })}
    </ul>
  );
}

function LearningObjectives({ objectives, inline }) {
  if (!Array.isArray(objectives) || !objectives.length) return null;
  return (
    <section className="academic-note-section">
      <h3>Learning objectives</h3>
      <ul>{objectives.map((objective, index) => <li key={index}>{inline(objective)}</li>)}</ul>
    </section>
  );
}

function ClassificationTables({ tables, sources, inline }) {
  if (!Array.isArray(tables) || !tables.length) return null;
  return (
    <section className="academic-note-section">
      <h3>Classification and organization</h3>
      {tables.map((table, tableIndex) => (
        <div className="classification-table-wrap" key={`${table.title}-${tableIndex}`}>
          <h4>{table.title}</h4>
          <table>
            <thead><tr>{(table.columns || []).map((column, index) => <th key={index}>{column}</th>)}</tr></thead>
            <tbody>{(table.rows || []).map((row, rowIndex) => (
              <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{inline(cell)}</td>)}</tr>
            ))}</tbody>
          </table>
          <SourceCitations references={table.sourceRefs} sources={sources} />
        </div>
      ))}
    </section>
  );
}

export default function StudyNotes({ guide, academic = {}, sources = [] }) {
  const sections = Array.isArray(guide.sections) ? guide.sections : [];
  const markers = Array.isArray(guide.markers) ? guide.markers : [];
  const references = Array.isArray(guide.references) ? guide.references : [];
  const reconciliation = guide.reconciliation || {};
  const courseLine = [academic.courseCode, academic.course].filter(Boolean).join(" · ");
  const uncitedSectionCount = sections.filter((section) => !section.sourceRefs?.length).length;
  const noteModeLabels = {
    comprehensive: "Comprehensive notes",
    understanding: "Understanding notes",
    examination: "Examination notes",
  };
  const availableTerms = [
    ...(Array.isArray(guide.terms) ? guide.terms : []),
    ...sections.flatMap((section) => (
      Array.isArray(section.keyTerms) ? section.keyTerms : []
    )),
  ].filter((item) => item && typeof item === "object");
  const termMeanings = new Map(
    availableTerms
      .map((item) => [
        String(item.term || item.word || "").trim().toLocaleLowerCase(),
        String(item.meaning || "").trim(),
      ])
      .filter(([term, meaning]) => term && meaning)
      .reverse(),
  );
  const inline = (text) => renderInline(text, termMeanings, guide.noteMode);
  const sourceNames = new Map(sources.map((source) => [source.id, source]));
  const sourcesBySegment = new Map(
    sources.flatMap((source) => (source.segments || []).map((segment) => [
      segment.sourceId,
      source,
    ])),
  );

  return (
    <article className="guide-document study-notes">
      <header className="study-guide-intro">
        {courseLine && <p className="academic-note-meta">{courseLine}{academic.level ? ` · ${academic.level}` : ""}{academic.semester ? ` · ${academic.semester}` : ""}</p>}
        <h2>{guide.title}</h2>
        {noteModeLabels[guide.noteMode] && <p className="note-mode-label">{noteModeLabels[guide.noteMode]}</p>}
        {guide.introduction && <p className="guide-introduction">{inline(guide.introduction)}</p>}
        {guide.overview && <p className="guide-intro">{inline(guide.overview)}</p>}
        <SourceCitations references={guide.sourceRefs} sources={sources} />
      </header>

      {sources.length > 0 && uncitedSectionCount > 0 && (
        <p className="citation-warning" role="note">
          Source verification needed: {uncitedSectionCount} section{uncitedSectionCount === 1 ? "" : "s"} has no page or source citation.
        </p>
      )}

      <LearningObjectives objectives={guide.learningObjectives} inline={inline} />

      {markers.length > 0 && (
        <section className="academic-note-section note-markers">
          <h3>What to pay attention to</h3>
          <div>{markers.map((marker, index) => <Marker marker={marker} sources={sources} key={`${marker.type}-${marker.concept}-${index}`} />)}</div>
        </section>
      )}

      {sections.length > 0 && (
        <section className="learning-path" aria-labelledby="guide-topics-title">
          <h3 id="guide-topics-title">Detailed explanation</h3>
          <ol className="learning-path-nav">
            {sections.map((section, index) => (
              <li key={`${section.heading}-${index}`}>
                <a href={`#study-topic-${index + 1}`}>{section.heading || `Topic ${index + 1}`}</a>
              </li>
            ))}
          </ol>
        </section>
      )}

      {sections.map((section, index) => (
        <section className="study-note-section" id={`study-topic-${index + 1}`} key={`${section.heading}-${index}`}>
          <header className="study-lesson-heading">
            <span className="study-note-number">{String(index + 1).padStart(2, "0")}</span>
            <h3>{section.heading || `Topic ${index + 1}`}</h3>
          </header>
          {section.content && <p className="study-lesson-content">{inline(section.content)}</p>}
          {section.points?.length > 0 && (
            <div className="study-key-ideas">
              <h4>Key ideas</h4>
              <ul>{section.points.map((point, pointIndex) => <li key={pointIndex}>{inline(point)}</li>)}</ul>
            </div>
          )}
          {section.keyTerms?.length > 0 && (
            <dl className="study-key-terms">
              {section.keyTerms.map((item, termIndex) => <React.Fragment key={`${item.term}-${termIndex}`}><dt>{item.term}</dt><dd>{item.meaning}</dd></React.Fragment>)}
            </dl>
          )}
          <SourceCitations references={section.sourceRefs} sources={sources} />
        </section>
      ))}

      <ClassificationTables tables={guide.classificationTables} sources={sources} inline={inline} />

      {Array.isArray(guide.clinicalCorrelations) && guide.clinicalCorrelations.length > 0 && (
        <section className="academic-note-section">
          <h3>Clinical correlations</h3>
          {guide.clinicalCorrelations.map((item, index) => (
            <article className="clinical-correlation" key={`${item.title}-${index}`}>
              <h4>{item.title}</h4><p>{inline(item.explanation)}</p>
              <SourceCitations references={item.sourceRefs} sources={sources} />
            </article>
          ))}
        </section>
      )}

      {Array.isArray(guide.mustUnderstand) && guide.mustUnderstand.length > 0 && (
        <section className="academic-note-section">
          <h3>Must understand</h3>
          {guide.mustUnderstand.map((item, index) => (
            <article key={`${item.concept}-${index}`}><h4>{item.concept}</h4><p>{item.reason}</p><SourceCitations references={item.sourceRefs} sources={sources} /></article>
          ))}
        </section>
      )}

      {(reconciliation.lectureScope?.length > 0 || reconciliation.supplementaryDetails?.length > 0 || reconciliation.disagreements?.length > 0) && (
        <section className="academic-note-section source-reconciliation">
          <h3>Source reconciliation</h3>
          {reconciliation.lectureScope?.length > 0 && <><h4>Lecturer's scope</h4><ul>{reconciliation.lectureScope.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
          {reconciliation.supplementaryDetails?.length > 0 && <><h4>Supplementary reference detail</h4><ul>{reconciliation.supplementaryDetails.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
          {reconciliation.disagreements?.map((item, index) => (
            <article className="source-disagreement" key={`${item.issue}-${index}`}>
              <h4>Source disagreement: {item.issue}</h4>
              <p><strong>Lecture:</strong> {inline(item.lectureClaim)}</p>
              <p><strong>Reference:</strong> {inline(item.referenceClaim)}</p>
              <SourceCitations references={item.sourceRefs} sources={sources} />
            </article>
          ))}
        </section>
      )}

      {guide.examinationFocus?.items?.length > 0 && (
        <section className="academic-note-section">
          <h3>Examination focus</h3>
          {guide.examinationFocus.items.map((item, index) => (
            <article key={`${item.concept}-${index}`}><h4>{item.concept}</h4><p>{item.reason}</p><small>Evidence basis: {item.basis}</small><SourceCitations references={item.sourceRefs} sources={sources} /></article>
          ))}
          {guide.examinationFocus.commonTraps?.length > 0 && <><h4>Common examination traps</h4><ul>{guide.examinationFocus.commonTraps.map((item, index) => <li key={index}><strong>{item.trap}</strong> {item.correction}<SourceCitations references={item.sourceRefs} sources={sources} /></li>)}</ul></>}
        </section>
      )}

      {guide.revisionSummary?.length > 0 && (
        <section className="academic-note-section revision-summary">
          <h3>Revision summary</h3>
          <ul>{guide.revisionSummary.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </section>
      )}

      {(guide.extractionLimitations?.length > 0 || guide.limitations?.length > 0) && (
        <section className="academic-note-section source-limitations">
          <h3>Source limitations</h3>
          <ul>{[...(guide.extractionLimitations || []), ...(guide.limitations || [])].map((item, index) => <li key={index}>{item}</li>)}</ul>
        </section>
      )}

      {references.length > 0 && (
        <section className="academic-note-section">
          <h3>References</h3>
          <ol>{references.map((reference, index) => (
            <li key={`${reference.sourceId}-${index}`}>
              <strong>{reference.name || sourceNames.get(reference.sourceId)?.name || sourcesBySegment.get(reference.sourceId)?.name || reference.sourceId}</strong>
              {reference.role && <span> · {reference.role}</span>}
              {(() => {
                const source = sourceNames.get(reference.sourceId)
                  || sourcesBySegment.get(reference.sourceId);
                const locationsForSource = source?.segments
                  ?.filter((segment) => segment.sourceId === reference.sourceId || reference.sourceId === source.id)
                  .map((segment) => segment.location)
                  .filter(Boolean) || [];
                const citationLocations = reference.locations?.length
                  ? reference.locations
                  : locationsForSource.length
                    ? locationsForSource
                    : reference.location ? [reference.location] : [];
                return citationLocations.length > 0 && <span> · {citationLocations.join(", ")}</span>;
              })()}
            </li>
          ))}</ol>
        </section>
      )}
    </article>
  );
}
