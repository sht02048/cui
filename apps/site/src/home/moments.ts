const MOMENTS = ["asked", "announced", "arriving", "waiting", "answered", "finished"] as const;

export type Moment = (typeof MOMENTS)[number];

interface TimedStep {
  moment: Moment;
  delay: number;
}

const TIMED_STEPS: Partial<Record<Moment, TimedStep>> = {
  asked: { moment: "announced", delay: 500 },
  announced: { moment: "arriving", delay: 400 },
  arriving: { moment: "waiting", delay: 900 },
  answered: { moment: "finished", delay: 400 },
};

export const findTimedStep = (moment: Moment) => TIMED_STEPS[moment];

export const hasReached = (current: Moment, target: Moment) =>
  MOMENTS.indexOf(current) >= MOMENTS.indexOf(target);
