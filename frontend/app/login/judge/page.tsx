'use client';
import RoleLoginForm from '../../../components/RoleLoginForm';

export default function JudgeLogin() {
  return (
    <RoleLoginForm
      role="judge"
      eyebrow="Judge portal"
      title="Sign in to judge"
      subtitle="Review courses and judge hackathon submissions."
      destination="/judge"
      otherHref="/login/learner"
      otherRole="learner"
    />
  );
}
