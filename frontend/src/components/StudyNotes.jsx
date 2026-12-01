import React from "react";

const renderInline = (text) => String(text).split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
  /^\*\*[^*]+\*\*$/.test(part)
    ? <strong key={index}>{part.slice(2, -2)}</strong>
    : <React.Fragment key={index}>{part}</React.Fragment>
));

export default function StudyNotes({ guide }) {
  const sections = guide.sections || [];

  return (
    <article className="guide-document study-notes">
      <header className="study-guide-intro">
        <h2>{guide.title}</h2>
        {guide.overview && <p className="guide-intro">{renderInline(guide.overview)}</p>}
      </header>

      {sections.length > 0 && (
        <section className="learning-path" aria-labelledby="guide-topics-title">
          <h3 id="guide-topics-title">Topics</h3>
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
            <span className="study-note-number">{index + 1}</span>
            <h3>{section.heading || `Topic ${index + 1}`}</h3>
          </header>
          {section.content && <p className="study-lesson-content">{renderInline(section.content)}</p>}
          {section.points?.length > 0 && (
            <div className="study-key-ideas">
              <h4>Key ideas</h4>
              <ul>{section.points.map((point, pointIndex) => <li key={pointIndex}>{renderInline(point)}</li>)}</ul>
            </div>
          )}
        </section>
      ))}
    </article>
  );
}
