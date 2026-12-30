import {useInfiniteQuery, useQuery} from "@tanstack/react-query"
import {Box, Flex, useBreakpointValue} from "@chakra-ui/react";
import Task from "@/components/items/Task.tsx";
import {loadCompletedItemsQuery, loadUncompletedItemsQuery} from "@/queries/LoadItemsQueries.tsx";
import type {TaskType} from "@/types/TaskType.ts";
import {groupByMonth, sortFutureTasks, sortSomeday} from '@/functions/Sorting.tsx'
import {isDatePast} from "@/functions/Dates.tsx";
import GroupMarker from "@/components/lists/GroupMarker.tsx";
import {useAtomValue} from "jotai";
import {filterContentAtom} from "@/global/atoms.ts";
import {useInView} from 'react-intersection-observer'
import {useEffect, useLayoutEffect, useRef} from "react";

const TasksList = () => {
    const isDesktop = useBreakpointValue(
        {base: false, md: true},
        {ssr: false}
    );

    const {data: uncompletedItems} = useQuery<TaskType[]>(loadUncompletedItemsQuery());

    const {
        data: completedPaginatedItems,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage
    } = useInfiniteQuery(loadCompletedItemsQuery());

    const filterContent = useAtomValue(filterContentAtom);

    const applyContentFilter = (item: TaskType) => {
        if (filterContent.important && !item.data.important) return false;
        if (!filterContent.tagIds.length) return true;
        return item.data.tags.some(tag => filterContent.tagIds.includes(tag.itemID));
    }

    const somedayRef = useRef<HTMLDivElement | null>(null);

    const scrollContainerRef = useRef<HTMLDivElement | null>(null);

    const {ref: loadMoreRef, inView} = useInView({
        root: scrollContainerRef.current,
        rootMargin: "800px",
        threshold: 0,
    });

    useLayoutEffect(() => {
        if (!uncompletedItems || !completedPaginatedItems) return;
        const node = somedayRef.current;
        if (!node || !node.offsetTop) return;
        scrollContainerRef.current?.scrollTo({
            top: node.offsetTop - 300,
        });
    });

    useEffect(() => {
        if (inView && hasNextPage && !isFetchingNextPage) {
            const timer = setTimeout(() => {
                fetchNextPage();
            }, 100); // to avoid rendering two pages at once
            return () => clearTimeout(timer);
        }
    }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

    if (!uncompletedItems || !completedPaginatedItems) return <></>;

    const tasks = uncompletedItems.filter((task) => task.data.date);

    const someday = uncompletedItems
        .filter((item) => !item.data.date)
        .filter((item) => !item.data.completed)
        .filter((item) => applyContentFilter(item))
        .sort(sortSomeday);

    const futureTasks = tasks
        .filter((task) => !task.data.completed)
        .filter((task) => !isDatePast(task.data.date))
        .filter((task) => applyContentFilter(task))
        .sort(sortFutureTasks);

    const overdueTasks = tasks
        .filter((task) => !task.data.completed)
        .filter((task) => isDatePast(task.data.date))
        .filter((task) => applyContentFilter(task))
        .sort(sortFutureTasks);

    const completedItems = completedPaginatedItems.pages
        .flat()
        .filter((item) => applyContentFilter(item));

    const renderGroupedTasks = (tasks: TaskType[], byCompletedDate = false) => {
        const groups = groupByMonth(tasks, byCompletedDate);
        return Object.entries(groups).map(([ym, groupTasks]) => {

            const dateString = new Date(
                byCompletedDate
                    ? groupTasks[0].data.completed
                    : groupTasks[0].data.date
            ).toLocaleDateString(undefined, {
                year: "numeric",
                month: "short",
            });

            const groupMarker = <GroupMarker text={dateString} adjacent={isDesktop as boolean}/>;

            const groupList = (
                <>
                    {groupTasks.map((task) => (
                        <Box key={task.itemID} position="relative">
                            <Task {...task} />
                        </Box>
                    ))}
                </>
            );

            return isDesktop ? (
                <Box key={ym} position="relative" mt="2.4rem">
                    {groupMarker}
                    {groupList}
                </Box>
            ) : (
                <Box key={ym} position="relative" mt="2.4rem">
                    <Box bg="primary" p="0.3rem 0"
                         position={groupTasks.length > 3 && !isDesktop ? "sticky" : "relative"}
                         zIndex="1" top="-2px">
                        {groupMarker}
                    </Box>
                    <Box bg="primary">
                        {groupList}
                    </Box>
                </Box>
            );
        });
    };

    const renderSomeday = (someday: TaskType[]) => {
        console.log("rendering");
        if (someday.length === 0) return <Box ref={somedayRef}/>;
        return (
            <Box position="relative" mt="2.4rem" ref={somedayRef}>
                <Box bg="primary.darker" position={someday.length > 3 && !isDesktop ? "sticky" : "relative"}
                     p="0.3rem 0.6rem 0.3rem 0.6rem" borderRadius="5px 5px 0 0" top="0"
                     zIndex="1">
                    <GroupMarker text="Someday" adjacent={false}/>
                </Box>
                <Box bg="primary.darker" p="0.3rem 0.6rem 0.3rem 0.6rem" borderRadius="0 0 5px 5px">
                    {someday.map((item) => (
                        <Box key={item.itemID} position="relative" mb="0.9rem">
                            <Task {...item} />
                        </Box>
                    ))}
                </Box>
            </Box>
        );
    };

    return (
        <Flex direction="column" height="100%" justifyContent="flex-end" m="0 auto">
            <Box overflowY="scroll" scrollbarWidth="none" ref={scrollContainerRef}>
                <Box w={{base: "95%", sm: "90%", md: "62%", lg: "50%"}} mx="auto"
                     position="relative" top="4.8rem"
                     paddingBottom="100px" animation="fade-in 0.05s">
                    {renderGroupedTasks(futureTasks)}

                    {renderGroupedTasks(overdueTasks)}

                    {renderSomeday(someday)}

                    {renderGroupedTasks(completedItems, true)}

                    {hasNextPage && (
                        <Box ref={loadMoreRef} h="1px" bg="primary.lighter"/>
                    )}
                </Box>
            </Box>
        </Flex>
    );
};

export default TasksList;