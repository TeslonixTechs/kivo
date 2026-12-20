import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { font, scaled } from "../theme";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const noteModeLabels = {
  comprehensive: "Comprehensive notes",
  understanding: "Understanding notes",
  examination: "Examination notes",
};

const markerMeta = {
  critical: { label: "Must understand", border: "#7C3AED", color: "#7C3AED" },
  "high-yield": { label: "Examination focus", border: "#D97706", color: "#B45309" },
  clinical: { label: "Clinical correlation", border: "#0891B2", color: "#0E7490" },
  extra: { label: "Supplementary", border: "#64748B", color: "#475569" },
};

function InlineText({ text, terms, mode, theme, style, onTermPress }) {
  const value = String(text ?? "");
  const names = [...terms.keys()].sort((a, b) => b.length - a.length);
  const termPattern = names.length ? `|\\b(?:${names.map(escapeRegex).join("|")})\\b` : "";
  const matcher = new RegExp(`\\*\\*[^*]+\\*\\*${termPattern}`, "gi");
  const nodes = [];
  let cursor = 0;
  let match;
  while ((match = matcher.exec(value)) !== null) {
    if (match.index > cursor) {
      nodes.push(value.slice(cursor, match.index));
    }
    const item = match[0];
    if (item.startsWith("**")) {
      nodes.push(
        <Text key={`${match.index}-b`} style={styles.bold}>
          {item.slice(2, -2)}
        </Text>,
      );
    } else {
      const meaning = terms.get(item.toLocaleLowerCase());
      nodes.push(
        <Text
          key={`${match.index}-t`}
          onPress={() => onTermPress({ term: item, meaning, mode })}
          style={[
            styles.termTrigger,
            { textDecorationColor: "#8B5CF6" },
          ]}
        >
          {item}
        </Text>,
      );
    }
    cursor = matcher.lastIndex;
  }
  if (cursor < value.length) {
    nodes.push(value.slice(cursor));
  }
  return <Text style={style}>{nodes}</Text>;
}

function SourceCitations({ references, sources, theme }) {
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
    <View style={styles.citations}>
      {references.map((reference, index) => {
        const source = locations.get(reference.sourceId);
        const location = reference.location || source?.location;
        return (
          <View
            key={`${reference.sourceId}-${location}-${index}`}
            style={[
              styles.citationChip,
              { borderColor: theme.border },
            ]}
          >
            <Text style={[styles.citationName, { color: theme.body, fontSize: scaled(theme, 10) }]}>
              {source?.name || reference.name || reference.sourceId}
            </Text>
            {location ? (
              <Text style={[styles.citationLoc, { color: theme.eyebrow, fontSize: scaled(theme, 9) }]}>
                {location}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export default function StudyNotes({
  theme,
  guide,
  academic = {},
  sources = [],
  onJumpToSection,
  onLayout,
  onSectionLayout,
}) {
  const [activeTerm, setActiveTerm] = useState(null);
  const sections = Array.isArray(guide.sections) ? guide.sections : [];
  const markers = Array.isArray(guide.markers) ? guide.markers : [];
  const references = Array.isArray(guide.references) ? guide.references : [];
  const reconciliation = guide.reconciliation || {};
  const courseLine = [academic.courseCode, academic.course].filter(Boolean).join(" · ");
  const uncitedSectionCount = sections.filter((section) => !section.sourceRefs?.length).length;

  const availableTerms = [
    ...(Array.isArray(guide.terms) ? guide.terms : []),
    ...sections.flatMap((section) => (Array.isArray(section.keyTerms) ? section.keyTerms : [])),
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

  const sourceNames = new Map(sources.map((source) => [source.id, source]));
  const sourcesBySegment = new Map(
    sources.flatMap((source) =>
      (source.segments || []).map((segment) => [segment.sourceId, source]),
    ),
  );

  const inline = (text, style) => (
    <InlineText
      text={text}
      terms={termMeanings}
      mode={guide.noteMode}
      theme={theme}
      style={style}
      onTermPress={setActiveTerm}
    />
  );

  return (
    <View
      onLayout={onLayout}
      style={[
        styles.document,
        theme.shadow,
        {
          backgroundColor: theme.surface,
          borderColor: theme.cardBorder,
        },
      ]}
    >
      <View style={styles.intro}>
        {courseLine ? (
          <Text style={[styles.courseMeta, { color: theme.primaryText, fontSize: scaled(theme, 11) }]}>
            {courseLine}
            {academic.level ? ` · ${academic.level}` : ""}
            {academic.semester ? ` · ${academic.semester}` : ""}
          </Text>
        ) : null}
        <Text style={[styles.title, { color: theme.heading, fontSize: scaled(theme, 29) }]}>
          {guide.title}
        </Text>
        {noteModeLabels[guide.noteMode] ? (
          <Text style={[styles.modeLabel, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
            {noteModeLabels[guide.noteMode]}
          </Text>
        ) : null}
        {guide.introduction ? inline(guide.introduction, [styles.introduction, { color: theme.body, fontSize: scaled(theme, 16), lineHeight: scaled(theme, 26) }]) : null}
        {guide.overview ? inline(guide.overview, [styles.overview, { color: theme.body, fontSize: scaled(theme, 17), lineHeight: scaled(theme, 28) }]) : null}
        <SourceCitations references={guide.sourceRefs} sources={sources} theme={theme} />
      </View>

      {sources.length > 0 && uncitedSectionCount > 0 ? (
        <View style={[styles.warningBanner, { backgroundColor: theme.amberBg, borderColor: theme.amberBorder }]}>
          <Text style={[styles.warningText, { color: theme.dark ? "#FDE68A" : "#92400E", fontSize: scaled(theme, 12) }]}>
            Source verification needed: {uncitedSectionCount} section
            {uncitedSectionCount === 1 ? "" : "s"} has no page or source citation.
          </Text>
        </View>
      ) : null}

      {Array.isArray(guide.learningObjectives) && guide.learningObjectives.length > 0 ? (
        <View style={[styles.section, { borderTopColor: theme.divider }]}>
          <Text style={[styles.sectionTitle, { color: theme.heading, fontSize: scaled(theme, 20) }]}>
            Learning objectives
          </Text>
          {guide.learningObjectives.map((objective, index) => (
            <View key={index} style={styles.bulletRow}>
              <Text style={[styles.bulletDot, { color: theme.body }]}>•</Text>
              {inline(objective, [styles.paragraph, { color: theme.body, flex: 1, fontSize: scaled(theme, 13), lineHeight: scaled(theme, 22) }])}
            </View>
          ))}
        </View>
      ) : null}

      {markers.length > 0 ? (
        <View style={[styles.section, { borderTopColor: theme.divider }]}>
          <Text style={[styles.sectionTitle, { color: theme.heading, fontSize: scaled(theme, 20) }]}>
            What to pay attention to
          </Text>
          <View style={styles.markersList}>
            {markers.map((marker, index) => {
              const meta = markerMeta[marker.type] || {
                label: marker.type,
                border: "#7C3AED",
                color: "#7C3AED",
              };
              return (
                <View
                  key={`${marker.type}-${marker.concept}-${index}`}
                  style={[
                    styles.marker,
                    {
                      backgroundColor: theme.dark ? "#171D38" : "#FAF9FF",
                      borderColor: theme.border,
                      borderLeftColor: meta.border,
                    },
                  ]}
                >
                  <Text style={[styles.markerType, { color: theme.dark ? "#C4B5FD" : meta.color, fontSize: scaled(theme, 9) }]}>
                    {meta.label}
                  </Text>
                  <Text style={[styles.markerConcept, { color: theme.text, fontSize: scaled(theme, 12) }]}>
                    {marker.concept}
                  </Text>
                  {marker.reason ? (
                    <Text style={[styles.markerMetaText, { color: theme.muted, fontSize: scaled(theme, 10) }]}>
                      {marker.reason}
                    </Text>
                  ) : null}
                  {marker.basis ? (
                    <Text style={[styles.markerMetaText, { color: theme.muted, fontSize: scaled(theme, 10) }]}>
                      Basis: {marker.basis}
                    </Text>
                  ) : null}
                  <SourceCitations references={marker.sourceRefs} sources={sources} theme={theme} />
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {sections.length > 0 ? (
        <View style={[styles.learningPath, { borderColor: theme.divider }]}>
          <Text style={[styles.learningPathTitle, { color: theme.heading, fontSize: scaled(theme, 14) }]}>
            Detailed explanation
          </Text>
          {sections.map((section, index) => (
            <Pressable
              key={`${section.heading}-${index}`}
              onPress={() => onJumpToSection && onJumpToSection(index)}
              style={styles.learningPathItem}
            >
              <Text style={[styles.learningPathNum, { color: "#7C3AED", fontSize: scaled(theme, 12) }]}>
                {index + 1}.
              </Text>
              <Text style={[styles.learningPathLink, { color: theme.dark ? "#E3E7F7" : "#505B73", fontSize: scaled(theme, 12) }]}>
                {section.heading || `Topic ${index + 1}`}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {sections.map((section, index) => (
        <View
          key={`${section.heading}-${index}`}
          onLayout={(event) =>
            onSectionLayout && onSectionLayout(index, event.nativeEvent.layout.y)
          }
          style={[styles.section, { borderTopColor: theme.divider }]}
        >
          <View style={styles.lessonHeading}>
            <Text style={[styles.lessonNumber, { fontSize: scaled(theme, 13) }]}>
              {String(index + 1).padStart(2, "0")}
            </Text>
            <Text style={[styles.sectionTitle, { color: theme.heading, flex: 1, fontSize: scaled(theme, 21) }]}>
              {section.heading || `Topic ${index + 1}`}
            </Text>
          </View>
          {section.content
            ? inline(section.content, [styles.lessonContent, { color: theme.body, fontSize: scaled(theme, 15), lineHeight: scaled(theme, 27) }])
            : null}
          {section.points?.length > 0 ? (
            <View style={styles.keyIdeas}>
              <Text style={[styles.subTitle, { color: theme.dark ? "#E3E7F7" : "#505B73", fontSize: scaled(theme, 13) }]}>
                Key ideas
              </Text>
              {section.points.map((point, pointIndex) => (
                <View key={pointIndex} style={styles.bulletRow}>
                  <Text style={[styles.bulletDot, { color: theme.body }]}>•</Text>
                  {inline(point, [styles.paragraph, { color: theme.body, flex: 1, fontSize: scaled(theme, 14), lineHeight: scaled(theme, 23) }])}
                </View>
              ))}
            </View>
          ) : null}
          {section.keyTerms?.length > 0 ? (
            <View style={styles.keyTerms}>
              {section.keyTerms.map((item, termIndex) => (
                <View key={`${item.term}-${termIndex}`} style={styles.keyTermRow}>
                  <Text style={[styles.termName, { color: theme.primaryText, fontSize: scaled(theme, 12) }]}>
                    {item.term}
                  </Text>
                  <Text style={[styles.termMeaning, { color: theme.body, fontSize: scaled(theme, 12) }]}>
                    {item.meaning}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          <SourceCitations references={section.sourceRefs} sources={sources} theme={theme} />
        </View>
      ))}

      {Array.isArray(guide.classificationTables) && guide.classificationTables.length > 0 ? (
        <View style={[styles.section, { borderTopColor: theme.divider }]}>
          <Text style={[styles.sectionTitle, { color: theme.heading, fontSize: scaled(theme, 20) }]}>
            Classification and organization
          </Text>
          {guide.classificationTables.map((table, tableIndex) => (
            <View key={`${table.title}-${tableIndex}`} style={styles.tableWrap}>
              <Text style={[styles.subHeading, { color: theme.dark ? "#E3E7F7" : "#29304A", fontSize: scaled(theme, 14) }]}>
                {table.title}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View>
                  <View style={[styles.tableRow, { backgroundColor: theme.dark ? "#20294B" : "#F6F4FF" }]}>
                    {(table.columns || []).map((col, colIdx) => (
                      <Text
                        key={colIdx}
                        style={[
                          styles.tableCell,
                          styles.tableHeadText,
                          {
                            borderColor: theme.border,
                            color: theme.dark ? "#FFFFFF" : "#3B0764",
                            fontSize: scaled(theme, 12),
                          },
                        ]}
                      >
                        {col}
                      </Text>
                    ))}
                  </View>
                  {(table.rows || []).map((row, rowIdx) => (
                    <View key={rowIdx} style={styles.tableRow}>
                      {row.map((cell, cellIdx) => (
                        <View
                          key={cellIdx}
                          style={[styles.tableCell, { borderColor: theme.border }]}
                        >
                          {inline(cell, [styles.paragraph, { color: theme.body, fontSize: scaled(theme, 12), lineHeight: scaled(theme, 18) }])}
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              </ScrollView>
              <SourceCitations references={table.sourceRefs} sources={sources} theme={theme} />
            </View>
          ))}
        </View>
      ) : null}

      {Array.isArray(guide.clinicalCorrelations) && guide.clinicalCorrelations.length > 0 ? (
        <View style={[styles.section, { borderTopColor: theme.divider }]}>
          <Text style={[styles.sectionTitle, { color: theme.heading, fontSize: scaled(theme, 20) }]}>
            Clinical correlations
          </Text>
          {guide.clinicalCorrelations.map((item, index) => (
            <View
              key={`${item.title}-${index}`}
              style={[styles.calloutBox, { borderColor: theme.border }]}
            >
              <Text style={[styles.subHeading, { color: theme.dark ? "#E3E7F7" : "#29304A", fontSize: scaled(theme, 14) }]}>
                {item.title}
              </Text>
              {inline(item.explanation, [styles.paragraph, { color: theme.body, fontSize: scaled(theme, 13), lineHeight: scaled(theme, 22) }])}
              <SourceCitations references={item.sourceRefs} sources={sources} theme={theme} />
            </View>
          ))}
        </View>
      ) : null}

      {Array.isArray(guide.mustUnderstand) && guide.mustUnderstand.length > 0 ? (
        <View style={[styles.section, { borderTopColor: theme.divider }]}>
          <Text style={[styles.sectionTitle, { color: theme.heading, fontSize: scaled(theme, 20) }]}>
            Must understand
          </Text>
          {guide.mustUnderstand.map((item, index) => (
            <View key={`${item.concept}-${index}`} style={{ marginTop: 10 }}>
              <Text style={[styles.subHeading, { color: theme.dark ? "#E3E7F7" : "#29304A", fontSize: scaled(theme, 14) }]}>
                {item.concept}
              </Text>
              <Text style={[styles.paragraph, { color: theme.body, fontSize: scaled(theme, 13), lineHeight: scaled(theme, 22) }]}>
                {item.reason}
              </Text>
              <SourceCitations references={item.sourceRefs} sources={sources} theme={theme} />
            </View>
          ))}
        </View>
      ) : null}

      {(reconciliation.lectureScope?.length > 0 ||
        reconciliation.supplementaryDetails?.length > 0 ||
        reconciliation.disagreements?.length > 0) ? (
        <View style={[styles.section, { borderTopColor: theme.divider }]}>
          <Text style={[styles.sectionTitle, { color: theme.heading, fontSize: scaled(theme, 20) }]}>
            Source reconciliation
          </Text>
          {reconciliation.lectureScope?.length > 0 ? (
            <>
              <Text style={[styles.subHeading, { color: theme.dark ? "#E3E7F7" : "#29304A", fontSize: scaled(theme, 14) }]}>
                Lecturer's scope
              </Text>
              {reconciliation.lectureScope.map((item, index) => (
                <View key={index} style={styles.bulletRow}>
                  <Text style={[styles.bulletDot, { color: theme.body }]}>•</Text>
                  <Text style={[styles.paragraph, { color: theme.body, flex: 1, fontSize: scaled(theme, 13) }]}>{item}</Text>
                </View>
              ))}
            </>
          ) : null}
          {reconciliation.supplementaryDetails?.length > 0 ? (
            <>
              <Text style={[styles.subHeading, { color: theme.dark ? "#E3E7F7" : "#29304A", fontSize: scaled(theme, 14) }]}>
                Supplementary reference detail
              </Text>
              {reconciliation.supplementaryDetails.map((item, index) => (
                <View key={index} style={styles.bulletRow}>
                  <Text style={[styles.bulletDot, { color: theme.body }]}>•</Text>
                  <Text style={[styles.paragraph, { color: theme.body, flex: 1, fontSize: scaled(theme, 13) }]}>{item}</Text>
                </View>
              ))}
            </>
          ) : null}
          {reconciliation.disagreements?.map((item, index) => (
            <View
              key={`${item.issue}-${index}`}
              style={[
                styles.calloutBox,
                {
                  backgroundColor: theme.amberBg,
                  borderColor: theme.amberBorder,
                },
              ]}
            >
              <Text style={[styles.subHeading, { color: theme.dark ? "#E3E7F7" : "#29304A", fontSize: scaled(theme, 14) }]}>
                Source disagreement: {item.issue}
              </Text>
              <Text style={[styles.paragraph, { color: theme.body, fontSize: scaled(theme, 13), marginTop: 4 }]}>
                <Text style={styles.bold}>Lecture: </Text>
                {inline(item.lectureClaim, styles.paragraph)}
              </Text>
              <Text style={[styles.paragraph, { color: theme.body, fontSize: scaled(theme, 13), marginTop: 4 }]}>
                <Text style={styles.bold}>Reference: </Text>
                {inline(item.referenceClaim, styles.paragraph)}
              </Text>
              <SourceCitations references={item.sourceRefs} sources={sources} theme={theme} />
            </View>
          ))}
        </View>
      ) : null}

      {guide.examinationFocus?.items?.length > 0 ? (
        <View style={[styles.section, { borderTopColor: theme.divider }]}>
          <Text style={[styles.sectionTitle, { color: theme.heading, fontSize: scaled(theme, 20) }]}>
            Examination focus
          </Text>
          {guide.examinationFocus.items.map((item, index) => (
            <View key={`${item.concept}-${index}`} style={{ marginTop: 10 }}>
              <Text style={[styles.subHeading, { color: theme.dark ? "#E3E7F7" : "#29304A", fontSize: scaled(theme, 14) }]}>
                {item.concept}
              </Text>
              <Text style={[styles.paragraph, { color: theme.body, fontSize: scaled(theme, 13), lineHeight: scaled(theme, 22) }]}>
                {item.reason}
              </Text>
              {item.basis ? (
                <Text style={[styles.markerMetaText, { color: theme.muted, fontSize: scaled(theme, 11), marginTop: 2 }]}>
                  Evidence basis: {item.basis}
                </Text>
              ) : null}
              <SourceCitations references={item.sourceRefs} sources={sources} theme={theme} />
            </View>
          ))}
          {guide.examinationFocus.commonTraps?.length > 0 ? (
            <>
              <Text style={[styles.subHeading, { color: theme.dark ? "#E3E7F7" : "#29304A", fontSize: scaled(theme, 14) }]}>
                Common examination traps
              </Text>
              {guide.examinationFocus.commonTraps.map((item, index) => (
                <View key={index} style={{ marginTop: 6 }}>
                  <Text style={[styles.paragraph, { color: theme.body, fontSize: scaled(theme, 13), lineHeight: scaled(theme, 22) }]}>
                    <Text style={styles.bold}>{item.trap} </Text>
                    {item.correction}
                  </Text>
                  <SourceCitations references={item.sourceRefs} sources={sources} theme={theme} />
                </View>
              ))}
            </>
          ) : null}
        </View>
      ) : null}

      {guide.revisionSummary?.length > 0 ? (
        <View
          style={[
            styles.section,
            styles.summaryBox,
            {
              borderTopColor: theme.divider,
              backgroundColor: theme.surfaceSummary,
              borderColor: theme.border,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: theme.heading, fontSize: scaled(theme, 20) }]}>
            Revision summary
          </Text>
          {guide.revisionSummary.map((item, index) => (
            <View key={index} style={styles.bulletRow}>
              <Text style={[styles.bulletDot, { color: theme.body }]}>•</Text>
              <Text style={[styles.paragraph, { color: theme.body, flex: 1, fontSize: scaled(theme, 13), lineHeight: scaled(theme, 22) }]}>
                {item}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {(guide.extractionLimitations?.length > 0 || guide.limitations?.length > 0) ? (
        <View
          style={[
            styles.limitationsBox,
            {
              backgroundColor: theme.amberBg,
              borderColor: theme.amberBorder,
            },
          ]}
        >
          <Text style={[styles.limitationsTitle, { color: theme.heading, fontSize: scaled(theme, 13) }]}>
            Source limitations
          </Text>
          {[...(guide.extractionLimitations || []), ...(guide.limitations || [])].map((item, index) => (
            <View key={index} style={styles.bulletRow}>
              <Text style={[styles.bulletDot, { color: theme.body }]}>•</Text>
              <Text style={[styles.paragraph, { color: theme.body, flex: 1, fontSize: scaled(theme, 12), lineHeight: scaled(theme, 20) }]}>
                {item}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {references.length > 0 ? (
        <View style={[styles.section, { borderTopColor: theme.divider }]}>
          <Text style={[styles.sectionTitle, { color: theme.heading, fontSize: scaled(theme, 20) }]}>
            References
          </Text>
          {references.map((reference, index) => {
            const source = sourceNames.get(reference.sourceId) || sourcesBySegment.get(reference.sourceId);
            const locationsForSource = source?.segments
              ?.filter((segment) => segment.sourceId === reference.sourceId || reference.sourceId === source.id)
              .map((segment) => segment.location)
              .filter(Boolean) || [];
            const citationLocations = reference.locations?.length
              ? reference.locations
              : locationsForSource.length
                ? locationsForSource
                : reference.location ? [reference.location] : [];
            return (
              <Text
                key={`${reference.sourceId}-${index}`}
                style={[styles.paragraph, { color: theme.body, fontSize: scaled(theme, 13), marginTop: 6 }]}
              >
                {index + 1}.{" "}
                <Text style={styles.bold}>
                  {reference.name || source?.name || reference.sourceId}
                </Text>
                {reference.role ? ` · ${reference.role}` : ""}
                {citationLocations.length > 0 ? ` · ${citationLocations.join(", ")}` : ""}
              </Text>
            );
          })}
        </View>
      ) : null}

      <Modal
        visible={Boolean(activeTerm)}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveTerm(null)}
      >
        <Pressable style={styles.tooltipBackdrop} onPress={() => setActiveTerm(null)}>
          <Pressable
            style={[
              styles.tooltipCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.dark ? "#4C3B75" : "#DDD6FE",
              },
            ]}
            onPress={() => {}}
          >
            <Text style={[styles.tooltipLabel, { color: theme.dark ? "#C4B5FD" : "#6D28D9", fontSize: scaled(theme, 10) }]}>
              {noteModeLabels[activeTerm?.mode] || "Term meaning"}
            </Text>
            <Text style={[styles.tooltipTerm, { color: theme.heading, fontSize: scaled(theme, 15) }]}>
              {activeTerm?.term}
            </Text>
            <Text style={[styles.tooltipBody, { color: theme.body, fontSize: scaled(theme, 13) }]}>
              {activeTerm?.meaning}
            </Text>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  document: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 26,
  },
  intro: {
    marginBottom: 14,
  },
  courseMeta: {
    fontFamily: font.extrabold,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  title: {
    fontFamily: font.editorial,
    fontWeight: "700",
    marginBottom: 8,
  },
  modeLabel: {
    fontFamily: font.semibold,
    marginBottom: 12,
  },
  introduction: {
    fontFamily: font.bold,
    marginBottom: 12,
  },
  overview: {
    fontFamily: font.editorial,
    marginBottom: 10,
  },
  warningBanner: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  warningText: {
    fontFamily: font.medium,
  },
  section: {
    borderTopWidth: 1,
    paddingVertical: 20,
  },
  lessonHeading: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 10,
    marginBottom: 8,
  },
  lessonNumber: {
    fontFamily: font.extrabold,
    color: "#7C3AED",
  },
  sectionTitle: {
    fontFamily: font.editorial,
    fontWeight: "700",
    marginBottom: 8,
  },
  subTitle: {
    fontFamily: font.extrabold,
    marginTop: 12,
    marginBottom: 6,
  },
  subHeading: {
    fontFamily: font.bold,
    marginTop: 12,
    marginBottom: 5,
  },
  lessonContent: {
    fontFamily: font.regular,
  },
  paragraph: {
    fontFamily: font.regular,
  },
  bold: {
    fontFamily: font.bold,
  },
  termTrigger: {
    fontFamily: font.semibold,
    textDecorationLine: "underline",
    textDecorationStyle: "dotted",
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 5,
  },
  bulletDot: {
    fontSize: 14,
    lineHeight: 22,
  },
  keyIdeas: {
    marginTop: 6,
  },
  keyTerms: {
    marginTop: 14,
    gap: 10,
  },
  keyTermRow: {
    gap: 3,
  },
  termName: {
    fontFamily: font.extrabold,
  },
  termMeaning: {
    fontFamily: font.regular,
    lineHeight: 20,
  },
  citations: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  citationChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 20,
  },
  citationName: {
    fontFamily: font.regular,
  },
  citationLoc: {
    fontFamily: font.regular,
  },
  markersList: {
    gap: 10,
    marginTop: 6,
  },
  marker: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 12,
    padding: 13,
    gap: 5,
  },
  markerType: {
    fontFamily: font.extrabold,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  markerConcept: {
    fontFamily: font.extrabold,
  },
  markerMetaText: {
    fontFamily: font.regular,
    lineHeight: 16,
  },
  learningPath: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 16,
    marginVertical: 6,
  },
  learningPathTitle: {
    fontFamily: font.bold,
    marginBottom: 10,
  },
  learningPathItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    paddingVertical: 4,
  },
  learningPathNum: {
    fontFamily: font.bold,
    minWidth: 18,
  },
  learningPathLink: {
    fontFamily: font.regular,
    flex: 1,
    lineHeight: 18,
  },
  tableWrap: {
    marginTop: 12,
  },
  tableRow: {
    flexDirection: "row",
  },
  tableCell: {
    minWidth: 120,
    maxWidth: 220,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  tableHeadText: {
    fontFamily: font.bold,
  },
  calloutBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginTop: 10,
  },
  summaryBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginTop: 10,
  },
  limitationsBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
  },
  limitationsTitle: {
    fontFamily: font.bold,
    marginBottom: 6,
  },
  tooltipBackdrop: {
    flex: 1,
    backgroundColor: "rgba(11,15,36,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  tooltipCard: {
    width: "100%",
    maxWidth: 320,
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  tooltipLabel: {
    fontFamily: font.extrabold,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  tooltipTerm: {
    fontFamily: font.bold,
  },
  tooltipBody: {
    fontFamily: font.regular,
    lineHeight: 20,
  },
});
