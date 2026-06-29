#include <gtest/gtest.h>
#include "ecs/Registry.h"
#include "ecs/Entity.h"
#include "components/Transform.h"

using namespace vrs;

class ECSTest : public ::testing::Test {
protected:
    void SetUp() override {
        registry = std::make_unique<ecs::Registry>();
    }
    
    std::unique_ptr<ecs::Registry> registry;
};

TEST_F(ECSTest, CreateEntity) {
    auto entity = registry->CreateEntity();
    EXPECT_TRUE(entity);
    EXPECT_GT(entity.id, 0);
}

TEST_F(ECSTest, AddComponent) {
    auto entity = registry->CreateEntity();
    
    auto& transform = registry->AddComponent<components::Transform>(entity);
    transform.position = Vector3(1, 2, 3);
    
    EXPECT_TRUE(registry->HasComponent<components::Transform>(entity));
    
    auto& retrieved = registry->GetComponent<components::Transform>(entity);
    EXPECT_EQ(retrieved.position.x, 1);
    EXPECT_EQ(retrieved.position.y, 2);
    EXPECT_EQ(retrieved.position.z, 3);
}

TEST_F(ECSTest, RemoveComponent) {
    auto entity = registry->CreateEntity();
    
    registry->AddComponent<components::Transform>(entity);
    EXPECT_TRUE(registry->HasComponent<components::Transform>(entity));
    
    registry->RemoveComponent<components::Transform>(entity);
    EXPECT_FALSE(registry->HasComponent<components::Transform>(entity));
}

TEST_F(ECSTest, DestroyEntity) {
    auto entity = registry->CreateEntity();
    registry->AddComponent<components::Transform>(entity);
    
    EXPECT_TRUE(registry->IsValid(entity));
    
    registry->DestroyEntity(entity);
    EXPECT_FALSE(registry->IsValid(entity));
}
