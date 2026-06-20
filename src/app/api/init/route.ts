import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { listWorkouts, listMeals, getDietGoal } from "@/lib/notion";
import { jstToday, jstMonthsAgo } from "@/lib/date-utils";
import { IS_DEMO } from "@/lib/api-utils";
import { getShiftedDemoWorkouts, getShiftedDemoMeals, DEMO_GOAL } from "@/lib/demo-data";

const getCachedInit = unstable_cache(
  async (workoutSince: string, mealSince: string) => {
    const [workouts, meals, dietGoal] = await Promise.all([
      listWorkouts(workoutSince || undefined),
      listMeals(mealSince || undefined),
      getDietGoal(),
    ]);
    return { workouts, meals, dietGoal };
  },
  ["init"],
  { revalidate: 60, tags: ["workouts", "meals", "diet-goal"] },
);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sinceParam = searchParams.get("since");

  if (IS_DEMO) {
    const today = jstToday();
    return NextResponse.json({
      workouts: getShiftedDemoWorkouts(today),
      meals: getShiftedDemoMeals(today),
      dietGoal: DEMO_GOAL,
    });
  }

  // workouts は今日基準で1ヶ月。
  // meals はダイエットカレンダー表示用に最長6ヶ月（目標期間は6ヶ月以内に制限済み）。
  // ?since=（空文字）の場合は全件取得（loadAllData 用）。
  const workoutSince = sinceParam === null ? jstMonthsAgo(1) : (sinceParam || "");
  const mealSince = sinceParam === null ? jstMonthsAgo(6) : (sinceParam || "");

  const data = await getCachedInit(workoutSince, mealSince);
  return NextResponse.json(data);
}
