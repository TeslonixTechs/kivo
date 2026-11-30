import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function StudyTerm({ term, meaning }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);
  const popupRef = useRef(null);
  const popupId = useId();

  useLayoutEffect(() => {
    if (!open) return undefined;
    const updatePosition = () => {
      if (!buttonRef.current || !popupRef.current) return;
      const anchor = buttonRef.current.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;
      popupRef.current.style.maxWidth = `${Math.max(0, viewportWidth - 24)}px`;
      const popup = popupRef.current.getBoundingClientRect();
      const padding = 12;
      const left = Math.min(
        Math.max(padding, anchor.left),
        Math.max(padding, viewportWidth - popup.width - padding)
      );
      const below = anchor.bottom + 8;
      const top = below + popup.height <= viewportHeight - padding
        ? below
        : Math.max(padding, anchor.top - popup.height - 8);
      setPosition({ top, left });
    };
    const closeOnOutsideClick = (event) => {
      if (!buttonRef.current?.contains(event.target) && !popupRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="study-term-trigger"
        aria-label={`Show definition of ${term}`}
        aria-expanded={open}
        aria-controls={open ? popupId : undefined}
        onClick={() => setOpen((value) => !value)}
      >{term}</button>
      {open && createPortal(
        <span
          ref={popupRef}
          id={popupId}
          className="study-term-popover"
          role="tooltip"
          style={{ top: position.top, left: position.left }}
        >{meaning}</span>,
        document.body
      )}
    </>
  );
}

const renderTerms = (text, definitions) => {
  if (!definitions.length) return text;
  const expression = new RegExp(
    `(^|[^\\p{L}\\p{N}_])(${definitions.map(({ term }) => escapeRegex(term)).join("|")})(?=$|[^\\p{L}\\p{N}_])`,
    "giu"
  );
  const parts = [];
  let lastIndex = 0;
  for (const match of text.matchAll(expression)) {
    const term = match[2];
    const start = match.index + match[1].length;
    const definition = definitions.find((item) => item.term.toLocaleLowerCase() === term.toLocaleLowerCase());
    if (!definition) continue;
    parts.push(text.slice(lastIndex, start));
    parts.push(<StudyTerm key={`${start}-${term}`} term={term} meaning={definition.meaning} />);
    lastIndex = start + term.length;
  }
  parts.push(text.slice(lastIndex));
  return parts;
};

const renderInline = (text, definitions = []) => {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) {
      return <strong key={index}>{renderTerms(part.slice(2, -2), definitions)}</strong>;
    }
    return <React.Fragment key={index}>{renderTerms(part, definitions)}</React.Fragment>;
  });
};

export default function StudyNotes({ guide }) {
  const [reviewedSections, setReviewedSections] = useState([]);
  const [checkedRevisionPoints, setCheckedRevisionPoints] = useState([]);
  const sections = guide.sections || [];
  const quickRevision = guide.quickRevision || [];
  const reviewedCount = reviewedSections.length;
  const definitions = [...(guide.terms || []), ...sections.flatMap((section) => section.keyTerms || [])]
    .map((item) => ({
      term: String(item.term || item.word || "").trim(),
      meaning: String(item.meaning || "").trim(),
    }))
    .filter((item) => item.term && item.meaning)
    .filter((item, index, list) => list.findIndex((entry) => entry.term.toLocaleLowerCase() === item.term.toLocaleLowerCase()) === index)
    .sort((a, b) => b.term.length - a.term.length);
  return (
    <article className="guide-document study-notes">
      <header className="study-guide-intro">
        <p className="eyebrow">GUIDED STUDY · {sections.length} {sections.length === 1 ? "LESSON" : "LESSONS"}</p>
        <h2>{guide.title}</h2>
        {guide.overview && <p className="guide-intro">{renderInline(guide.overview, definitions)}</p>}
      </header>

      {sections.length > 0 && (
        <section className="learning-path" aria-label="Study guide learning path">
          <div className="learning-path-heading">
            <div><p className="eyebrow">YOUR LEARNING PATH</p><h3>Work through each lesson</h3></div>
            <span>{reviewedCount} of {sections.length} reviewed</span>
          </div>
          <div className="learning-path-progress" role="progressbar" aria-label="Lessons reviewed" aria-valuemin="0" aria-valuemax={sections.length} aria-valuenow={reviewedCount}>
            <i style={{ width: `${(reviewedCount / sections.length) * 100}%` }} />
          </div>
          <nav className="learning-path-nav" aria-label="Guide lessons">
            {sections.map((section, index) => (
              <a href={`#study-topic-${index + 1}`} key={`${section.heading}-${index}`}>
                <span>{String(index + 1).padStart(2, "0")}</span>{section.heading}
              </a>
            ))}
          </nav>
          <div className="learning-objectives">
            <strong>By the end, you’ll have studied:</strong>
            <ul>{sections.map((section, index) => <li key={`${section.heading}-objective-${index}`}>{section.heading}</li>)}</ul>
          </div>
        </section>
      )}

      {sections.map((section, index) => (
        <section className="study-note-section" id={`study-topic-${index + 1}`} key={`${section.heading}-${index}`}>
          <header className="study-lesson-heading">
            <span className="study-note-number">LESSON {String(index + 1).padStart(2, "0")}</span>
            <h3>{section.heading}</h3>
          </header>
          {section.content && <p className="study-lesson-content">{renderInline(section.content, definitions)}</p>}
          {section.points?.length > 0 && (
            <div className="study-key-ideas">
              <h4>Key ideas</h4>
              <ul>{section.points.map((point, pointIndex) => <li key={pointIndex}>{renderInline(point, definitions)}</li>)}</ul>
            </div>
          )}
          {section.keyTerms?.length > 0 && (
            <div className="study-vocabulary">
              <h4>Important vocabulary</h4>
              <div className="study-vocabulary-grid">
                {section.keyTerms.map((term, termIndex) => (
                  <div className="study-vocabulary-card" key={termIndex}>
                    <strong>{renderInline(term.term || term.word, definitions)}</strong>
                    <p>{renderInline(term.meaning, definitions)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          <button
            type="button"
            className={`lesson-review-toggle ${reviewedSections.includes(index) ? "reviewed" : ""}`}
            aria-pressed={reviewedSections.includes(index)}
            onClick={() => setReviewedSections((current) => current.includes(index)
              ? current.filter((item) => item !== index)
              : [...current, index])}
          >
            <span aria-hidden="true">{reviewedSections.includes(index) ? "✓" : index + 1}</span>
            {reviewedSections.includes(index) ? "Lesson reviewed" : "Mark lesson as reviewed"}
          </button>
        </section>
      ))}

      {quickRevision.length > 0 && (
        <section className="quick-revision">
          <p className="eyebrow">RECALL & REVIEW</p>
          <h3>Quick revision</h3>
          <p className="quick-revision-hint">Try to recall each idea before checking it off.</p>
          <ul>{quickRevision.map((item, index) => (
            <li key={index}>
              <label>
                <input
                  type="checkbox"
                  checked={checkedRevisionPoints.includes(index)}
                  onChange={() => setCheckedRevisionPoints((current) => current.includes(index)
                    ? current.filter((point) => point !== index)
                    : [...current, index])}
                />
                <span>{renderInline(item, definitions)}</span>
              </label>
            </li>
          ))}</ul>
          <p className="revision-progress">{checkedRevisionPoints.length} of {quickRevision.length} points recalled</p>
        </section>
      )}
    </article>
  );
}
