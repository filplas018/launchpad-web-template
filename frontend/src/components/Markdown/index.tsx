import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Props = {
  content: string;
};

// Obsah z CMS jako Markdown bez raw HTML: `skipHtml` zahodí HTML značky a výchozí urlTransform
// react-markdown odstraní nebezpečná schémata odkazů (javascript:, data: …).
export function Markdown({ content }: Props) {
  return (
    <div className="prose-content">
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml>
        {content}
      </ReactMarkdown>
    </div>
  );
}
