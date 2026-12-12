import { buildHeadline } from '../utils/headline';

export default function HeadlineSentence({ monitors }) {
  const { primary, secondary, tone } = buildHeadline(monitors);

  return (
    <div className="headline-block">
      <h1 className="headline-serif">{primary}</h1>
      {secondary && (
        <p className={`headline-sub ${tone === 'muted' ? 'headline-sub-muted' : ''}`}>
          {secondary}
        </p>
      )}
    </div>
  );
}
