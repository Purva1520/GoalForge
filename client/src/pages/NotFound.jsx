import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { buttonVariants } from '../components/ui/button-variants.js';
import { EmptyState } from '../components/ui/misc.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function NotFound() {
  useDocumentTitle('Not found');
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <EmptyState
        icon={Compass}
        title="This page doesn’t exist"
        description="The link may be broken or the page may have moved."
        action={
          <Link to="/" className={buttonVariants({ variant: 'primary' })}>
            Back to GoalForge
          </Link>
        }
      />
    </div>
  );
}
