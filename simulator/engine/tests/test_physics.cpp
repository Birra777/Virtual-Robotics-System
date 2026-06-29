#include <gtest/gtest.h>
#include "physics/PhysicsInterface.h"

using namespace vrs;

class PhysicsTest : public ::testing::Test {
protected:
    void SetUp() override {
        // Physics tests would require actual physics engine initialization
    }
};

TEST_F(PhysicsTest, VectorOperations) {
    Vector3 a(1, 2, 3);
    Vector3 b(4, 5, 6);
    
    Vector3 sum = a + b;
    EXPECT_EQ(sum.x, 5);
    EXPECT_EQ(sum.y, 7);
    EXPECT_EQ(sum.z, 9);
    
    Vector3 diff = b - a;
    EXPECT_EQ(diff.x, 3);
    EXPECT_EQ(diff.y, 3);
    EXPECT_EQ(diff.z, 3);
    
    Vector3 scaled = a * 2.0f;
    EXPECT_EQ(scaled.x, 2);
    EXPECT_EQ(scaled.y, 4);
    EXPECT_EQ(scaled.z, 6);
}

TEST_F(PhysicsTest, QuaternionIdentity) {
    Quaternion q;  // Default constructor should create identity
    EXPECT_EQ(q.w, 1);
    EXPECT_EQ(q.x, 0);
    EXPECT_EQ(q.y, 0);
    EXPECT_EQ(q.z, 0);
}

TEST_F(PhysicsTest, TransformDefault) {
    Transform t;
    EXPECT_EQ(t.position.x, 0);
    EXPECT_EQ(t.position.y, 0);
    EXPECT_EQ(t.position.z, 0);
    EXPECT_EQ(t.rotation.w, 1);
    EXPECT_EQ(t.scale.x, 1);
    EXPECT_EQ(t.scale.y, 1);
    EXPECT_EQ(t.scale.z, 1);
}
