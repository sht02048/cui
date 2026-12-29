import { useOptimistic, useState, useTransition } from "react";

export function useTransitionChoice<Option extends string>(initial: Option) {
  const [shown, setShown] = useState(initial);
  const [chosen, setChosen] = useOptimistic(shown);
  const [isPending, startTransition] = useTransition();

  const choose = (option: Option) =>
    startTransition(() => {
      setChosen(option);
      setShown(option);
    });

  return { shown, chosen, isPending, choose };
}
